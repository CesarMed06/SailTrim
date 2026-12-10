import { afterEach, describe, expect, it, vi } from 'vitest'
import { analyzeTrimStream } from '../gemini'
import i18n from '../../i18n'

const realFetch = globalThis.fetch

function sseResponse(chunks: string[], finish = 'STOP'): Response {
  const encoder = new TextEncoder()
  const events =
    finish && !chunks.some((chunk) => chunk.includes('finishReason'))
      ? [...chunks, `data: {"candidates":[{"finishReason":"${finish}"}]}\n\n`]
      : chunks
  const body = new ReadableStream({
    start(controller) {
      for (const chunk of events) controller.enqueue(encoder.encode(chunk))
      controller.close()
    },
  })
  return { ok: true, status: 200, body } as unknown as Response
}

function sseText(text: string): Response {
  return sseResponse([`data: {"candidates":[{"content":{"parts":[{"text":${JSON.stringify(text)}}]}}]}\n\n`])
}

afterEach(() => {
  globalThis.fetch = realFetch
  vi.restoreAllMocks()
})

const conditions = {
  angle: 45,
  force: 3,
  speedKnots: 12,
  boatType: 'monohull',
  experience: 'intermediate',
  seaState: 3,
  mode: 'manual',
} as const

const SPANISH_REPLY =
  '## Resumen\n\nEl barco navega con el viento de la amura a fuerza nueve y la mar está enorme. ' +
  'La prioridad es reducir la vela mayor para que la tripulación pueda trabajar con seguridad, ' +
  'y para que el foque no flamee cuando el viento entra por la proa. Cazar la escota del foque ' +
  'y revisar la jarcia antes de cada racha.'

const ENGLISH_REPLY =
  '## Summary\n\nThe boat sails with the wind off the bow at force nine and the sea is huge. ' +
  'The priority is to reduce the mainsail so the crew can work with safety, and so the jib does ' +
  'not flail when the wind comes over the bow. Trim the jib sheet and check the rigging before each puff.'

describe('analyzeTrimStream', () => {
  it('delivers the plan while it is written instead of waiting for the whole answer', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse([
        'data: {"candidates":[{"content":{"parts":[{"text":"## Resumen"}]}}]}\n\n',
        'data: {"candidates":[{"content":{"parts":[{"text":" Caza el pajarín."}]}}]}\n\n',
      ]),
    )
    globalThis.fetch = fetchMock as unknown as typeof fetch

    const seen: string[] = []
    const text = await analyzeTrimStream(conditions, 'k', (partial) => seen.push(partial))

    expect(seen).toEqual(['## Resumen', '## Resumen Caza el pajarín.'])
    expect(text).toBe('## Resumen Caza el pajarín.')
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(':streamGenerateContent')
  })

  it('sends the current conditions and asks for the full plan', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      sseResponse(['data: {"candidates":[{"content":{"parts":[{"text":"ok"}]}}]}\n\n']),
    )
    globalThis.fetch = fetchMock as unknown as typeof fetch

    await analyzeTrimStream(conditions, 'k', () => {})

    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined
    const body = JSON.parse(String(init?.body)) as { contents: { parts: { text: string }[] }[] }
    const prompt = body.contents[0]?.parts[0]?.text ?? ''

    expect(prompt).toContain('45°')
    expect(prompt).toMatch(/trim/i)
  })

  it('asks again when the reply comes back in the wrong language', async () => {
    await i18n.changeLanguage('en')
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(sseText(SPANISH_REPLY))
      .mockResolvedValueOnce(sseText(ENGLISH_REPLY))
    globalThis.fetch = fetchMock as unknown as typeof fetch

    const text = await analyzeTrimStream(conditions, 'k', () => {})

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(text).toBe(ENGLISH_REPLY)

    const retryInit = fetchMock.mock.calls[1]?.[1] as RequestInit | undefined
    const retryBody = JSON.parse(String(retryInit?.body)) as { contents: { parts: { text: string }[] }[] }
    expect(retryBody.contents[0]?.parts[0]?.text).toContain('only in English')

    await i18n.changeLanguage('es')
  })
})
