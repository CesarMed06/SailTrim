import { describe, expect, it } from 'vitest'
import { MAX_LOG_ENTRIES, logbookToText, parseLogbook, sanitizeEntry, summarize, trimEntries, type LogEntry } from '../logbook'

const entry = (id: string, createdAt: number): LogEntry => ({
  id,
  createdAt,
  boatType: 'monohull',
  windForce: 4,
  windAngle: 45,
  experience: 'intermediate',
  mode: 'manual',
  summary: id,
  plan: '## Resumen\n\nViento estable.',
  note: '',
})

describe('summarize', () => {
  it('prefers the structured plan summary', () => {
    expect(summarize('## Resumen\n\nTexto largo', 'Estable y plano')).toBe('Estable y plano')
  })

  it('falls back to the first line of the plan', () => {
    expect(summarize('## Resumen\n\nViento estable.')).toBe('Resumen')
  })

  it('cuts a long summary', () => {
    const long = 'a'.repeat(300)
    const result = summarize('', long)
    expect(result.length).toBeLessThanOrEqual(240)
    expect(result.endsWith('…')).toBe(true)
  })
})

describe('sanitizeEntry', () => {
  it('keeps a valid entry', () => {
    expect(sanitizeEntry(entry('a', 1))).not.toBeNull()
  })

  it('drops an entry without a plan', () => {
    expect(sanitizeEntry({ ...entry('a', 1), plan: '' })).toBeNull()
  })

  it('drops an entry with an unknown boat type', () => {
    expect(sanitizeEntry({ ...entry('a', 1), boatType: 'submarine' })).toBeNull()
  })

  it('drops an entry with a wind force out of range', () => {
    expect(sanitizeEntry({ ...entry('a', 1), windForce: 20 })).toBeNull()
  })
})

describe('parseLogbook', () => {
  it('returns an empty list for broken storage', () => {
    expect(parseLogbook(null)).toEqual([])
    expect(parseLogbook('{oops')).toEqual([])
    expect(parseLogbook('{"not":"an array"}')).toEqual([])
  })

  it('keeps only the valid entries', () => {
    const raw = JSON.stringify([entry('a', 2), { id: 'b' }, entry('c', 1)])
    expect(parseLogbook(raw).map((item) => item.id)).toEqual(['a', 'c'])
  })
})

describe('trimEntries', () => {
  it('keeps the newest entries when over the limit', () => {
    const entries = Array.from({ length: MAX_LOG_ENTRIES + 3 }, (_, index) => entry(`e${index}`, index))
    const kept = trimEntries(entries).map((item) => item.id)
    expect(kept).toHaveLength(MAX_LOG_ENTRIES)
    expect(kept).not.toContain('e0')
    expect(kept).toContain(`e${MAX_LOG_ENTRIES + 2}`)
  })
})

describe('logbookToText', () => {
  it('exports the plan with a fenced JSON block and no marker', () => {
    const plan = '## Resumen\n\nViento estable.\n\n<!--TRIM_PLAN_JSON-->\n{"summary":"Estable","mainsail":[{"item":"Cunningham","setting":"Flojo"}],"headsail":[],"rigging":[],"crew":[],"safety":[]}'
    const text = logbookToText([{ ...entry('a', 1), plan }], 'es-ES')
    expect(text).toContain('## Resumen')
    expect(text).toContain('Cunningham')
    expect(text).not.toContain('TRIM_PLAN_JSON')
    expect(text).toContain('```json')
  })
})
