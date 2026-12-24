import { describe, expect, it } from 'vitest'
import http from 'node:http'
import net from 'node:net'
import {
  acceptKey,
  buildPayload,
  createWindState,
  encodeTextFrame,
  startMockServer,
  stepWind,
} from '../nmea-mock-server.mjs'
import { parseNmeaSentence, parseSignalKDelta, processFeedBuffer } from '../../src/lib/nmea-parser'

function readFrame(buffer) {
  if (buffer.length < 2) return null
  const opcode = buffer[0] & 0x0f
  let length = buffer[1] & 0x7f
  let offset = 2
  if (length === 126) {
    if (buffer.length < 4) return null
    length = buffer.readUInt16BE(2)
    offset = 4
  } else if (length === 127) {
    if (buffer.length < 10) return null
    length = Number(buffer.readBigUInt64BE(2))
    offset = 10
  }
  if (buffer.length < offset + length) return null
  return { opcode, payload: buffer.subarray(offset, offset + length), rest: buffer.subarray(offset + length) }
}

function httpStatus(port) {
  return new Promise((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port, path: '/', agent: false, headers: { Connection: 'close' } }, (res) => {
        res.resume()
        resolve(res.statusCode)
      })
      .on('error', reject)
  })
}

describe('nmea mock server helpers', () => {
  it('computes the WebSocket accept key from the RFC example', () => {
    expect(acceptKey('dGhlIHNhbXBsZSBub25jZQ==')).toBe('s3pPLMBiTxaQ9kYGzzhZRbK+xOo=')
  })

  it('encodes short and extended text frames', () => {
    const short = encodeTextFrame('hello')
    expect([...short.subarray(0, 2)]).toEqual([0x81, 5])
    expect(short.subarray(2).toString()).toBe('hello')

    const longText = 'x'.repeat(300)
    const long = encodeTextFrame(longText)
    expect(long[0]).toBe(0x81)
    expect(long[1]).toBe(126)
    expect(long.readUInt16BE(2)).toBe(300)
    expect(long.subarray(4).toString()).toBe(longText)
  })

  it('keeps wind inside bounds and wraps direction after many steps', () => {
    let state = createWindState()
    expect(state).toEqual({ direction: 45, speed: 12 })
    let wrapped = false
    let previous = state.direction
    for (let i = 0; i < 200; i++) {
      state = stepWind(state, () => 1)
      expect(state.direction).toBeGreaterThanOrEqual(0)
      expect(state.direction).toBeLessThan(360)
      expect(state.speed).toBeGreaterThanOrEqual(5)
      expect(state.speed).toBeLessThanOrEqual(24)
      if (state.direction < previous) wrapped = true
      previous = state.direction
    }
    expect(wrapped).toBe(true)

    let low = createWindState({ speed: 6, direction: 0 })
    for (let i = 0; i < 200; i++) {
      low = stepWind(low, () => 0)
      expect(low.speed).toBeGreaterThanOrEqual(5)
      expect(low.direction).toBeLessThan(360)
    }
    expect(low.speed).toBe(5)
  })

  it('builds a payload that the app parser reads as wind', () => {
    const payload = buildPayload({ direction: 45, speed: 12 })
    const parts = payload.trim().split('\n')
    expect(parts).toHaveLength(2)

    const nmea = parseNmeaSentence(parts[0])
    expect(nmea).not.toBeNull()
    expect(nmea.direction).toBe(45)
    expect(nmea.speedKnots).toBe(12)
    expect(nmea.isTrue).toBe(true)
    expect(nmea.force).toBe(4)

    const delta = parseSignalKDelta(parts[1])
    expect(delta).not.toBeNull()
    expect(Math.round(delta.direction)).toBe(45)
    expect(delta.speedKnots).toBe(12)
    expect(delta.isTrue).toBe(true)

    const { lines, latestWind } = processFeedBuffer(payload, [])
    expect(lines).toHaveLength(2)
    expect(lines.every((line) => line.parsed !== null && line.error === null)).toBe(true)
    expect(latestWind.speedKnots).toBe(12)
  })
})

describe('nmea mock server', () => {
  it('answers plain HTTP requests with 426', async () => {
    const server = await startMockServer({ port: 0, interval: 1000 })
    try {
      expect(await httpStatus(server.port)).toBe(426)
    } finally {
      await server.close()
    }
  })

  it('accepts a WebSocket handshake and streams parseable wind frames', async () => {
    const server = await startMockServer({ port: 0, interval: 40 })
    let socket
    try {
      const key = 'dGhlIHNhbXBsZSBub25jZQ=='
      const received = await new Promise((resolve, reject) => {
        socket = net.connect(server.port, '127.0.0.1', () => {
          socket.write(
            [
              'GET /signalk/v1/stream HTTP/1.1',
              `Host: 127.0.0.1:${server.port}`,
              'Upgrade: websocket',
              'Connection: Upgrade',
              `Sec-WebSocket-Key: ${key}`,
              'Sec-WebSocket-Version: 13',
              '',
              '',
            ].join('\r\n')
          )
        })
        let buffer = Buffer.alloc(0)
        let handshake = ''
        const timer = setTimeout(() => reject(new Error('timeout waiting for a wind frame')), 3000)
        socket.on('data', (chunk) => {
          buffer = Buffer.concat([buffer, chunk])
          if (!handshake) {
            const end = buffer.indexOf('\r\n\r\n')
            if (end === -1) return
            handshake = buffer.subarray(0, end).toString()
            buffer = buffer.subarray(end + 4)
          }
          const frame = readFrame(buffer)
          if (!frame) return
          clearTimeout(timer)
          expect(handshake).toContain('101 Switching Protocols')
          expect(handshake).toContain(`Sec-WebSocket-Accept: ${acceptKey(key)}`)
          expect(frame.opcode).toBe(1)
          resolve(frame.payload.toString())
        })
        socket.on('error', reject)
      })

      expect(received.trim().split('\n')).toHaveLength(2)
      const { lines, latestWind } = processFeedBuffer(received, [])
      expect(lines).toHaveLength(2)
      expect(lines.every((line) => line.parsed !== null)).toBe(true)
      expect(latestWind.isTrue).toBe(true)
      expect(latestWind.speedKnots).toBeGreaterThanOrEqual(5)
      expect(latestWind.speedKnots).toBeLessThanOrEqual(24)
    } finally {
      if (socket) socket.destroy()
      await server.close()
    }
  })
})
