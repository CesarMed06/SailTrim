import { describe, expect, it } from 'vitest'
import {
  MAX_LOG_ENTRIES,
  logbookToJson,
  logbookToMarkdown,
  logbookToText,
  parseLogbook,
  sanitizeEntry,
  summarize,
  trimEntries,
  type LogEntry,
  type LogbookLabels,
} from '../logbook'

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

const labels: LogbookLabels = {
  title: 'Tu bitácora',
  exported: (date) => `Exportada el ${date}`,
  boat: 'Barco',
  angle: 'Ángulo',
  wind: 'Viento',
  sea: 'Mar',
  level: 'Nivel',
  mode: 'Modo',
  summary: 'Resumen',
  notes: 'Notas',
  boatType: (type) => `boat:${type}`,
  experience: (level) => `level:${level}`,
  windAngle: (angle) => `angle:${angle}`,
  modeLabel: (mode) => `mode:${mode}`,
  seaState: (sea) => `sea:${sea}`,
  planGroups: { mainsail: 'Mayor', headsail: 'Foque', rigging: 'Jarcia', crew: 'Tripulación', safety: 'Seguridad' },
}

describe('logbookToMarkdown', () => {
  it('builds a markdown document with conditions, notes and the plan', () => {
    const plan =
      '## Resumen\n\nViento estable.\n\n<!--TRIM_PLAN_JSON-->\n{"summary":"Estable","mainsail":[],"headsail":[],"rigging":[],"crew":[],"safety":[]}'
    const text = logbookToMarkdown(
      [
        {
          ...entry('a', new Date('2026-05-02T10:30:00').getTime()),
          seaState: 2,
          note: 'Cunningham flojo',
          plan,
        },
      ],
      'es-ES',
      labels,
      new Date('2026-12-18T09:00:00').getTime(),
    )
    expect(text).toContain('# Tu bitácora')
    expect(text).toContain('**Barco:** boat:monohull')
    expect(text).toContain('**Ángulo:** 45° angle:45')
    expect(text).toContain('**Viento:** F4')
    expect(text).toContain('**Mar:** sea:2')
    expect(text).toContain('**Nivel:** level:intermediate')
    expect(text).toContain('**Modo:** mode:manual')
    expect(text).toContain('**Resumen:** a')
    expect(text).toContain('**Notas:** Cunningham flojo')
    expect(text).toContain('### Resumen')
    expect(text).not.toContain('TRIM_PLAN_JSON')
    expect(text).not.toContain('```json')
  })

  it('skips the sea state and note when they are empty', () => {
    const text = logbookToMarkdown([entry('a', 1)], 'es-ES', labels, 1)
    expect(text).not.toContain('**Mar:**')
    expect(text).not.toContain('**Notas:**')
    expect(text).toContain('### Resumen')
  })

  it('falls back to the structured settings when the plan has no markdown', () => {
    const plan =
      '<!--TRIM_PLAN_JSON-->\n{"summary":"Estable","mainsail":[{"item":"Cunningham","setting":"Flojo","reason":"Poca bolsa"}],"headsail":[],"rigging":[],"crew":[],"safety":["Chaleco puesto"]}'
    const text = logbookToMarkdown([{ ...entry('a', 1), plan }], 'es-ES', labels, 1)
    expect(text).toContain('Estable')
    expect(text).toContain('### Mayor')
    expect(text).toContain('**Cunningham** — Flojo (Poca bolsa)')
    expect(text).toContain('### Seguridad')
    expect(text).toContain('- Chaleco puesto')
  })

  it('returns an empty string without entries', () => {
    expect(logbookToMarkdown([], 'es-ES', labels)).toBe('')
  })
})

describe('logbookToJson', () => {
  it('exports entries with ISO dates and clean plan data', () => {
    const plan =
      '## Resumen\n\nViento estable.\n\n<!--TRIM_PLAN_JSON-->\n{"summary":"Estable","mainsail":[{"item":"Cunningham","setting":"Flojo"}],"headsail":[],"rigging":[],"crew":[],"safety":[]}'
    const raw = logbookToJson(
      [{ ...entry('a', new Date('2026-05-02T10:30:00Z').getTime()), note: 'Bien', plan }],
      new Date('2026-12-18T09:00:00Z').getTime(),
    )
    const data = JSON.parse(raw)
    expect(data.app).toBe('SailTrim')
    expect(data.version).toBe(1)
    expect(data.exportedAt).toBe('2026-12-18T09:00:00.000Z')
    expect(data.entries).toHaveLength(1)
    const first = data.entries[0]
    expect(first.id).toBe('a')
    expect(first.createdAt).toBe('2026-05-02T10:30:00.000Z')
    expect(first.boatType).toBe('monohull')
    expect(first.windForce).toBe(4)
    expect(first.seaState).toBeNull()
    expect(first.note).toBe('Bien')
    expect(first.plan).toBe('## Resumen\n\nViento estable.')
    expect(first.settings.mainsail[0]).toEqual({ item: 'Cunningham', setting: 'Flojo' })
    expect(raw).not.toContain('TRIM_PLAN_JSON')
  })

  it('keeps the sea state and leaves settings empty when the plan has no JSON', () => {
    const data = JSON.parse(logbookToJson([{ ...entry('a', 1), seaState: 3 }], 1))
    expect(data.entries[0].seaState).toBe(3)
    expect(data.entries[0].settings).toBeNull()
    expect(data.entries[0].plan).toBe('## Resumen\n\nViento estable.')
  })
})
