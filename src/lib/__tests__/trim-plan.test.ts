import { describe, expect, it } from 'vitest'
import { TRIM_PLAN_MARKER, formatTrimPlan, parseTrimPlan, splitTrimPlan } from '../trim-plan'

const plan = {
  summary: 'Force 4 close reach with full sail',
  mainsail: [{ item: 'Cunningham', setting: 'Just tight', reason: 'Centre the draft' }],
  headsail: [{ item: 'Sheet lead', setting: '1 cm forward' }],
  rigging: [{ item: 'Backstay', setting: 'Eased' }],
  crew: [{ item: 'Helm', setting: 'To leeward' }],
  safety: ['Target heel 15–20°'],
}

describe('splitTrimPlan', () => {
  it('separates the markdown from the structured plan', () => {
    const raw = `## Summary\n\nSteady breeze.\n\n${TRIM_PLAN_MARKER}\n${JSON.stringify(plan)}`
    const result = splitTrimPlan(raw)

    expect(result.markdown).toBe('## Summary\n\nSteady breeze.')
    expect(result.plan?.mainsail[0]?.setting).toBe('Just tight')
    expect(result.plan?.safety).toEqual(['Target heel 15–20°'])
  })

  it('keeps the whole text when there is no marker', () => {
    const result = splitTrimPlan('## Summary\n\nSteady breeze.')

    expect(result.markdown).toBe('## Summary\n\nSteady breeze.')
    expect(result.plan).toBeNull()
  })

  it('hides a marker that is still arriving during the stream', () => {
    const result = splitTrimPlan('## Summary\n\nSteady breeze.\n\n<!--TRIM_PLAN_JS')

    expect(result.markdown).toBe('## Summary\n\nSteady breeze.')
    expect(result.plan).toBeNull()
  })

  it('keeps the markdown when the JSON is broken', () => {
    const result = splitTrimPlan(`## Summary\n\nSteady breeze.\n\n${TRIM_PLAN_MARKER}\n{"mainsail":`)

    expect(result.markdown).toBe('## Summary\n\nSteady breeze.')
    expect(result.plan).toBeNull()
  })

  it('accepts a fenced JSON block after the marker', () => {
    const result = splitTrimPlan(`## Summary\n\n${TRIM_PLAN_MARKER}\n\`\`\`json\n${JSON.stringify(plan)}\n\`\`\``)

    expect(result.plan?.summary).toBe('Force 4 close reach with full sail')
  })
})

describe('parseTrimPlan', () => {
  it('drops incomplete entries and returns null for an empty plan', () => {
    const parsed = parseTrimPlan(
      JSON.stringify({
        mainsail: [{ item: 'Cunningham', setting: 'Just tight' }, { item: 'Outhaul' }, 'boom'],
        safety: ['  Reef early  ', 7],
      }),
    )

    expect(parsed?.mainsail).toHaveLength(1)
    expect(parsed?.safety).toEqual(['Reef early'])
    expect(parseTrimPlan('{}')).toBeNull()
  })
})

describe('formatTrimPlan', () => {
  it('writes the markdown and a pretty JSON block', () => {
    const raw = `## Summary\n\nSteady breeze.\n\n${TRIM_PLAN_MARKER}\n${JSON.stringify(plan)}`
    const formatted = formatTrimPlan(raw)

    expect(formatted.startsWith('## Summary\n\nSteady breeze.\n\n```json\n')).toBe(true)
    const json = formatted.slice(formatted.indexOf('```json\n') + 8, formatted.lastIndexOf('\n```'))
    expect(JSON.parse(json)).toEqual(plan)
  })

  it('returns only the markdown when there is no structured plan', () => {
    expect(formatTrimPlan('## Summary\n\nSteady breeze.')).toBe('## Summary\n\nSteady breeze.')
  })
})
