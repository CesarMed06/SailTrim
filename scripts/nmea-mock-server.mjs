#!/usr/bin/env node
import http from 'node:http'
import crypto from 'node:crypto'
import { pathToFileURL } from 'node:url'

const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
const DEFAULTS = { host: '127.0.0.1', port: 3000, interval: 1000, direction: 45, speed: 12 }
const MIN_SPEED = 5
const MAX_SPEED = 24

const USAGE = `SailTrim mock NMEA / Signal K server

Usage: node scripts/nmea-mock-server.mjs [options]

  --port       TCP port (default 3000)
  --host       Interface to bind (default 127.0.0.1, use 0.0.0.0 for other devices)
  --interval   Milliseconds between wind updates (default 1000)
  --quiet      Do not print each update
  --help       Show this help`

export function acceptKey(key) {
  return crypto.createHash('sha1').update(key + WS_GUID).digest('base64')
}

export function encodeTextFrame(text) {
  const payload = Buffer.from(text, 'utf8')
  const length = payload.length
  if (length < 126) {
    return Buffer.concat([Buffer.from([0x81, length]), payload])
  }
  if (length < 65536) {
    const header = Buffer.alloc(4)
    header[0] = 0x81
    header[1] = 126
    header.writeUInt16BE(length, 2)
    return Buffer.concat([header, payload])
  }
  const header = Buffer.alloc(10)
  header[0] = 0x81
  header[1] = 127
  header.writeBigUInt64BE(BigInt(length), 2)
  return Buffer.concat([header, payload])
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function round1(value) {
  return Math.round(value * 10) / 10
}

export function createWindState(overrides = {}) {
  return {
    direction: overrides.direction ?? DEFAULTS.direction,
    speed: overrides.speed ?? DEFAULTS.speed,
  }
}

export function stepWind(state, rand = Math.random) {
  const directionDelta = (rand() * 2 - 1) * 4
  const speedDelta = (rand() * 2 - 1) * 0.8 + (DEFAULTS.speed - state.speed) * 0.08
  const wrapped = (((state.direction + directionDelta) % 360) + 360) % 360
  const direction = Math.min(359.9, round1(wrapped))
  const speed = round1(clamp(state.speed + speedDelta, MIN_SPEED, MAX_SPEED))
  return { direction, speed }
}

function nmeaBodyChecksum(body) {
  let checksum = 0
  for (let i = 1; i < body.length; i++) {
    checksum ^= body.charCodeAt(i)
  }
  return checksum.toString(16).toUpperCase().padStart(2, '0')
}

export function buildPayload(wind) {
  const degrees = String(Math.round(wind.direction) % 360).padStart(3, '0')
  const knots = wind.speed.toFixed(1)
  const body = `$IIMWV,${degrees},T,${knots},N,A`
  const mwv = `${body}*${nmeaBodyChecksum(body)}`
  const delta = JSON.stringify({
    updates: [
      {
        values: [
          { path: 'environment.wind.directionTrue', value: Math.round(((wind.direction * Math.PI) / 180) * 10000) / 10000 },
          { path: 'environment.wind.speedTrue', value: Math.round((wind.speed / 1.94384) * 100) / 100 },
        ],
      },
    ],
  })
  return `${mwv}\n${delta}\n`
}

export async function startMockServer(options = {}) {
  const host = options.host ?? DEFAULTS.host
  const port = options.port ?? DEFAULTS.port
  const interval = options.interval ?? DEFAULTS.interval
  const onTick = options.onTick
  const clients = new Set()

  const server = http.createServer((req, res) => {
    res.writeHead(426, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('This server only speaks WebSocket. Connect to ws://host:port/signalk/v1/stream\n')
  })

  server.on('upgrade', (req, socket) => {
    const key = req.headers['sec-websocket-key']
    if (!key) {
      socket.end('HTTP/1.1 400 Bad Request\r\n\r\n')
      return
    }
    socket.write(
      [
        'HTTP/1.1 101 Switching Protocols',
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Accept: ${acceptKey(key)}`,
      ].join('\r\n') + '\r\n\r\n'
    )
    socket.setNoDelay(true)
    clients.add(socket)
    const remove = () => clients.delete(socket)
    socket.on('close', remove)
    socket.on('error', remove)
    socket.on('data', (chunk) => {
      const opcode = chunk[0] & 0x0f
      if (opcode === 0x8) {
        socket.end(Buffer.from([0x88, 0x00]))
        remove()
      } else if (opcode === 0x9) {
        socket.write(Buffer.from([0x8a, 0x00]))
      }
    })
  })

  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, host, resolve)
  })

  const address = server.address()
  const boundPort = typeof address === 'object' && address ? address.port : port
  const publicHost = host === '0.0.0.0' ? 'localhost' : host
  const url = `ws://${publicHost}:${boundPort}/signalk/v1/stream`

  let state = createWindState(options)
  const tick = () => {
    state = stepWind(state, options.rand)
    const payload = buildPayload(state)
    const frame = encodeTextFrame(payload)
    for (const client of clients) {
      if (!client.destroyed) client.write(frame)
    }
    if (onTick) onTick({ ...state, payload, clients: clients.size })
    return payload
  }

  const timer = setInterval(tick, interval)
  if (typeof timer.unref === 'function') timer.unref()

  const close = () =>
    new Promise((resolve) => {
      clearInterval(timer)
      for (const client of clients) client.destroy()
      clients.clear()
      if (typeof server.closeAllConnections === 'function') server.closeAllConnections()
      server.close(() => resolve())
    })

  return { url, port: boundPort, tick, close }
}

function parseArgs(argv) {
  const options = { ...DEFAULTS, quiet: false, help: false }
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--help' || arg === '-h') options.help = true
    else if (arg === '--quiet' || arg === '-q') options.quiet = true
    else if (arg === '--port' || arg === '-p') options.port = Number(argv[++i])
    else if (arg === '--host') options.host = String(argv[++i])
    else if (arg === '--interval') options.interval = Number(argv[++i])
  }
  return options
}

function validateOptions(options) {
  if (!Number.isInteger(options.port) || options.port < 0 || options.port > 65535) {
    throw new Error('Invalid --port: use a number between 0 and 65535')
  }
  if (!Number.isFinite(options.interval) || options.interval < 50) {
    throw new Error('Invalid --interval: use at least 50 milliseconds')
  }
  if (!options.host) {
    throw new Error('Invalid --host: use an address such as 127.0.0.1 or 0.0.0.0')
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  if (options.help) {
    console.log(USAGE)
    return
  }
  validateOptions(options)
  const server = await startMockServer({
    ...options,
    onTick: options.quiet
      ? undefined
      : ({ direction, speed, clients }) => {
          console.log(`wind ${direction.toFixed(1).padStart(5)}°  ${speed.toFixed(1).padStart(4)} kn  clients: ${clients}`)
        },
  })
  console.log('SailTrim mock NMEA / Signal K server')
  console.log(`Listening on ${server.url}`)
  console.log('Run "npm run dev", open the NMEA panel in the local app and connect to that URL.')
  console.log('HTTPS pages block ws://: use the local dev server (http://localhost:5173).')
  console.log('Press Ctrl+C to stop.')
  const stop = async () => {
    await server.close()
    process.exit(0)
  }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)
}

const isEntry = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isEntry) {
  main().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}
