import { beforeEach, describe, expect, it } from 'vitest'
import { LAST_PLAN_KEY, parseStoredPlan, readLastPlan, writeLastPlan } from '../last-plan'
import type { PlanSnapshot } from '../plan-share'

const snapshot: PlanSnapshot = {
  lang: 'es',
  result: '## Resumen\n\nViento estable.',
  conditions: {
    boatType: 'monohull',
    windForce: 4,
    windAngle: 45,
    seaState: 2,
    experience: 'intermediate',
    mode: 'manual',
  },
}

beforeEach(() => {
  localStorage.clear()
})

describe('last plan', () => {
  it('reads what it writes with a timestamp', () => {
    writeLastPlan(snapshot)
    const stored = readLastPlan()
    expect(stored?.result).toBe(snapshot.result)
    expect(stored?.conditions).toEqual(snapshot.conditions)
    expect(stored?.lang).toBe('es')
    expect(stored?.savedAt).toBeGreaterThan(0)
  })

  it('rejects broken storage', () => {
    expect(parseStoredPlan(null)).toBeNull()
    expect(parseStoredPlan('{oops')).toBeNull()
    expect(parseStoredPlan('[]')).toBeNull()
  })

  it('rejects a plan without a valid timestamp', () => {
    expect(parseStoredPlan(JSON.stringify(snapshot))).toBeNull()
    expect(parseStoredPlan(JSON.stringify({ ...snapshot, savedAt: 0 }))).toBeNull()
    expect(parseStoredPlan(JSON.stringify({ ...snapshot, savedAt: 'ayer' }))).toBeNull()
  })

  it('rejects a plan with invalid conditions', () => {
    expect(
      parseStoredPlan(
        JSON.stringify({ ...snapshot, savedAt: 10, conditions: { ...snapshot.conditions, boatType: 'submarine' } }),
      ),
    ).toBeNull()
  })

  it('returns null when nothing is stored', () => {
    expect(readLastPlan()).toBeNull()
    expect(localStorage.getItem(LAST_PLAN_KEY)).toBeNull()
  })
})
