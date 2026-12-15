import { sanitizeConditions, type LogConditions } from './logbook'

export interface PlanSnapshot {
  lang: 'es' | 'en'
  result: string
  conditions: LogConditions
}

const SHARE_VERSION = 1
const FLAG_DEFLATE = 'z'
const FLAG_RAW = 'r'
const MAX_TOKEN_LENGTH = 200000
const MAX_BYTES = 150000
const MAX_RESULT_LENGTH = 30000

export function sanitizeSnapshot(value: unknown): PlanSnapshot | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  const lang = record.lang === 'es' || record.lang === 'en' ? record.lang : null
  const result = typeof record.result === 'string' ? record.result : ''
  if (!lang || !result.trim() || result.length > MAX_RESULT_LENGTH) return null
  const conditions = sanitizeConditions(record.conditions)
  if (!conditions) return null
  return { lang, result, conditions }
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize))
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> | null {
  if (!value || value.length % 4 === 1 || !/^[A-Za-z0-9_-]+$/.test(value)) return null
  const padding = '='.repeat((4 - (value.length % 4)) % 4)
  let binary: string
  try {
    binary = atob(value.replace(/-/g, '+').replace(/_/g, '/') + padding)
  } catch {
    return null
  }
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

async function runTransform(
  bytes: Uint8Array<ArrayBuffer>,
  transform: CompressionStream | DecompressionStream,
  limit: number,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const writer = transform.writable.getWriter()
  const reader = transform.readable.getReader()
  void writer
    .write(bytes)
    .then(() => writer.close())
    .catch(() => {})
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      if (!value || value.length === 0) continue
      total += value.length
      if (total > limit) {
        await reader.cancel().catch(() => {})
        return null
      }
      chunks.push(value)
    }
  } catch {
    return null
  }
  const output = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    output.set(chunk, offset)
    offset += chunk.length
  }
  return output
}

async function deflateBytes(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer> | null> {
  if (typeof CompressionStream === 'undefined') return null
  try {
    const packed = await runTransform(bytes, new CompressionStream('deflate-raw'), MAX_BYTES)
    if (!packed || packed.length >= bytes.length) return null
    return packed
  } catch {
    return null
  }
}

async function inflateBytes(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer> | null> {
  if (typeof DecompressionStream === 'undefined') return null
  try {
    return await runTransform(bytes, new DecompressionStream('deflate-raw'), MAX_BYTES)
  } catch {
    return null
  }
}

export async function encodeSharedPlan(snapshot: PlanSnapshot): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify({ v: SHARE_VERSION, ...snapshot }))
  const packed = await deflateBytes(bytes)
  if (packed) return `${FLAG_DEFLATE}${toBase64Url(packed)}`
  return `${FLAG_RAW}${toBase64Url(bytes)}`
}

export async function decodeSharedPlan(token: string): Promise<PlanSnapshot | null> {
  if (!token || token.length > MAX_TOKEN_LENGTH) return null
  const flag = token.charAt(0)
  if (flag !== FLAG_DEFLATE && flag !== FLAG_RAW) return null
  const raw = fromBase64Url(token.slice(1))
  if (!raw || raw.length > MAX_BYTES) return null
  const bytes = flag === FLAG_DEFLATE ? await inflateBytes(raw) : raw
  if (!bytes) return null
  let parsed: unknown
  try {
    parsed = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object') return null
  if ((parsed as { v?: unknown }).v !== SHARE_VERSION) return null
  return sanitizeSnapshot(parsed)
}

export async function buildShareLink(snapshot: PlanSnapshot, baseUrl: string): Promise<string> {
  const token = await encodeSharedPlan(snapshot)
  return `${baseUrl.replace(/#.*$/, '')}#plan=${token}`
}

export function readShareToken(hash: string): string | null {
  const clean = hash.startsWith('#') ? hash.slice(1) : hash
  if (!clean) return null
  const token = new URLSearchParams(clean).get('plan')
  return token && token.length > 0 ? token : null
}
