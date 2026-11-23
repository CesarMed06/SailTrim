import { describe, expect, it } from 'vitest'
import { windColor, windColorAlpha, windIntensity } from '../wind-color'

describe('windColor', () => {
  it('starts calm and ends in a storm colour', () => {
    expect(windColor(0)).toBe('#7dd3fc')
    expect(windColor(12)).toBe('#be185d')
  })

  it('mixes the stops for a force in between', () => {
    expect(windColor(3)).toBe('#2bd3c4')
  })

  it('clamps forces outside the scale', () => {
    expect(windColor(-4)).toBe(windColor(0))
    expect(windColor(30)).toBe(windColor(12))
  })

  it('builds an rgba string that can tint a surface', () => {
    expect(windColorAlpha(0, 0.5)).toBe('rgba(125, 211, 252, 0.5)')
    expect(windColorAlpha(12, 2)).toBe('rgba(190, 24, 93, 1)')
  })

  it('reports the intensity between 0 and 1', () => {
    expect(windIntensity(0)).toBe(0)
    expect(windIntensity(6)).toBe(0.5)
    expect(windIntensity(20)).toBe(1)
  })
})
