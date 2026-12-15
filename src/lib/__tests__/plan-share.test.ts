import { afterEach, describe, expect, it, vi } from 'vitest'
import { buildShareLink, decodeSharedPlan, encodeSharedPlan, readShareToken, type PlanSnapshot } from '../plan-share'

const basePlan = (overrides: Partial<PlanSnapshot> = {}): PlanSnapshot => ({
  lang: 'es',
  result: '## Resumen\n\nViento estable.\n\n<!--TRIM_PLAN_JSON-->\n{"summary":"Estable"}',
  conditions: {
    boatType: 'monohull',
    windForce: 4,
    windAngle: 45,
    seaState: 2,
    experience: 'intermediate',
    mode: 'manual',
  },
  ...overrides,
})

function base64Url(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function rawToken(payload: unknown): string {
  return `r${base64Url(JSON.stringify(payload))}`
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('plan share token', () => {
  it('round-trips a plan', async () => {
    const token = await encodeSharedPlan(basePlan())
    expect(await decodeSharedPlan(token)).toEqual(basePlan())
  })

  it('compresses long plans into a URL-safe token', async () => {
    const plan = basePlan({ result: `## Resumen\n\n${'Viento estable y mar plana. '.repeat(40)}` })
    const token = await encodeSharedPlan(plan)
    expect(token).toMatch(/^[zr][A-Za-z0-9_-]+$/)
    expect(token.length).toBeLessThan(JSON.stringify(plan).length)
    expect(await decodeSharedPlan(token)).toEqual(plan)
  })

  it('falls back to an uncompressed token when compression is missing', async () => {
    vi.stubGlobal('CompressionStream', undefined)
    const token = await encodeSharedPlan(basePlan())
    expect(token.startsWith('r')).toBe(true)
    expect(await decodeSharedPlan(token)).toEqual(basePlan())
  })

  it('keeps the English language and an unset sea state', async () => {
    const plan = basePlan({ lang: 'en', conditions: { ...basePlan().conditions, seaState: undefined } })
    const token = await encodeSharedPlan(plan)
    expect(await decodeSharedPlan(token)).toEqual(plan)
  })

  it('rejects a malformed token', async () => {
    expect(await decodeSharedPlan('')).toBeNull()
    expect(await decodeSharedPlan('xabc')).toBeNull()
    expect(await decodeSharedPlan('z$$$')).toBeNull()
    expect(await decodeSharedPlan('r')).toBeNull()
    expect(await decodeSharedPlan(`r${'A'.repeat(200001)}`)).toBeNull()
  })

  it('rejects a compressed token with broken data', async () => {
    expect(await decodeSharedPlan(`z${base64Url('not a deflate stream')}`)).toBeNull()
  })

  it('rejects tampered payloads', async () => {
    expect(await decodeSharedPlan(rawToken({ v: 2, ...basePlan() }))).toBeNull()
    expect(await decodeSharedPlan(rawToken({ v: 1, ...basePlan(), lang: 'fr' }))).toBeNull()
    expect(await decodeSharedPlan(rawToken({ v: 1, ...basePlan(), result: '   ' }))).toBeNull()
    expect(await decodeSharedPlan(rawToken({ v: 1, ...basePlan(), result: 'a'.repeat(30001) }))).toBeNull()
    expect(
      await decodeSharedPlan(rawToken({ v: 1, ...basePlan(), conditions: { ...basePlan().conditions, windForce: 20 } })),
    ).toBeNull()
    expect(
      await decodeSharedPlan(rawToken({ v: 1, ...basePlan(), conditions: { ...basePlan().conditions, boatType: 'submarine' } })),
    ).toBeNull()
    expect(await decodeSharedPlan(rawToken('hola'))).toBeNull()
  })
})

describe('plan share link', () => {
  it('builds a link with the plan in the hash and strips an old hash', async () => {
    const link = await buildShareLink(basePlan(), 'https://sail-trim.vercel.app/#otra')
    expect(link.startsWith('https://sail-trim.vercel.app/#plan=')).toBe(true)
    const token = readShareToken(new URL(link).hash)
    expect(await decodeSharedPlan(token ?? '')).toEqual(basePlan())
  })

  it('reads only the plan parameter from the hash', () => {
    expect(readShareToken('')).toBeNull()
    expect(readShareToken('#logbook')).toBeNull()
    expect(readShareToken('#plan=')).toBeNull()
    expect(readShareToken('#plan=zabc')).toBe('zabc')
    expect(readShareToken('plan=zabc')).toBe('zabc')
  })
})
