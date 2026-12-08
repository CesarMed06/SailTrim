import { describe, expect, it } from 'vitest'
import { getSamplePlan } from '../sample-plan'
import { splitTrimPlan } from '../../lib/trim-plan'

const HEADINGS = ['## 📋', '## ⛵', '## 🔺', '## 🏗️', '## 👥', '## ⚠️']

describe('getSamplePlan', () => {
  it('returns the Spanish plan by default', () => {
    const plan = getSamplePlan('es')
    expect(plan).toContain('Vela mayor')
    expect(plan).toContain('Foque / Genoa')
  })

  it('returns the English plan for English', () => {
    const plan = getSamplePlan('en')
    expect(plan).toContain('Mainsail')
    expect(plan).toContain('Jib / Genoa')
  })

  it('keeps the six sections of a real trim plan in both languages', () => {
    for (const lang of ['es', 'en']) {
      const plan = getSamplePlan(lang)
      for (const heading of HEADINGS) {
        expect(plan).toContain(heading)
      }
      expect(plan.split('\n').filter((line) => line.startsWith('- ')).length).toBeGreaterThan(10)
    }
  })

  it('falls back to Spanish for any other language', () => {
    expect(getSamplePlan('fr')).toBe(getSamplePlan('es'))
  })

  it('carries a valid structured plan after the markdown', () => {
    for (const lang of ['es', 'en']) {
      const { markdown, plan } = splitTrimPlan(getSamplePlan(lang))
      expect(markdown).not.toContain('TRIM_PLAN_JSON')
      expect(plan?.mainsail.length).toBeGreaterThan(0)
      expect(plan?.safety.length).toBeGreaterThan(0)
    }
  })
})
