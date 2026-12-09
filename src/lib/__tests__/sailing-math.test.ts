import { describe, expect, it } from 'vitest'
import { apparentWind, trueWind, vmg, vmgDownwind } from '../sailing-math'

describe('sailing-math', () => {
  it('returns the true wind when the boat is stopped', () => {
    const r = apparentWind(10, 45, 0)
    expect(r.speedKnots).toBeCloseTo(10, 5)
    expect(r.angleDeg).toBeCloseTo(45, 5)
  })

  it('increases wind speed and shifts it forward when beating', () => {
    const r = apparentWind(10, 45, 5)
    expect(r.speedKnots).toBeCloseTo(13.99, 1)
    expect(r.angleDeg).toBeCloseTo(30.36, 2)
  })

  it('gives a headwind when running straight downwind at boat speed', () => {
    const r = apparentWind(10, 180, 5)
    expect(r.speedKnots).toBeCloseTo(5, 5)
    expect(r.angleDeg).toBeCloseTo(180, 5)
  })

  it('round-trips apparent wind back to true wind', () => {
    const aw = apparentWind(12, 60, 6)
    const tw = trueWind(aw.speedKnots, aw.angleDeg, 6)
    expect(tw.speedKnots).toBeCloseTo(12, 3)
    expect(tw.angleDeg).toBeCloseTo(60, 2)
  })

  it('computes VMG to windward', () => {
    expect(vmg(5, 45)).toBeCloseTo(3.5355, 3)
    expect(vmg(6, 30)).toBeCloseTo(5.196, 2)
  })

  it('computes VMG downwind', () => {
    expect(vmgDownwind(6, 150)).toBeCloseTo(5.196, 2)
  })
})
