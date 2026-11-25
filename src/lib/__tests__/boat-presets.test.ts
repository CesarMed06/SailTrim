import { describe, expect, it } from 'vitest'
import { BOAT_PRESETS, applyBoatPreset } from '../boat-presets'
import type { BoatProfile } from '../../hooks/useBoatProfile'

const baseProfile: BoatProfile = {
  boatName: 'Alisio',
  model: '',
  lengthMeters: null,
  beamMeters: null,
  draftMeters: 3.2,
  depthMeters: 1.4,
  rigType: 'other',
  rigTypeOther: 'Vela cangreja',
  hullMaterial: 'other',
  hullMaterialOther: 'Ferrocemento',
  year: null,
}

describe('boat presets', () => {
  it('lists the catalogue boats with plausible dimensions', () => {
    expect(BOAT_PRESETS.length).toBeGreaterThanOrEqual(4)
    for (const preset of BOAT_PRESETS) {
      expect(preset.model.length).toBeGreaterThan(0)
      expect(preset.lengthMeters).toBeGreaterThan(8)
      expect(preset.beamMeters).toBeGreaterThan(2)
      expect(preset.draftMeters).toBeGreaterThan(0.8)
      expect(preset.draftMeters).toBeLessThan(preset.beamMeters)
      expect(preset.year).toBeGreaterThan(1950)
    }
  })

  it('fills model, dimensions, rig, material and year', () => {
    const bavaria = BOAT_PRESETS[0]!
    expect(applyBoatPreset(bavaria)).toEqual({
      model: 'Bavaria 34',
      lengthMeters: 10.85,
      beamMeters: 3.48,
      draftMeters: 1.85,
      rigType: 'sloop',
      rigTypeOther: '',
      hullMaterial: 'fiberglass',
      hullMaterialOther: '',
      year: 1999,
    })
  })

  it('keeps the boat name and the hand-typed puntal out of the patch', () => {
    const patch = applyBoatPreset(BOAT_PRESETS[1]!)
    expect(patch).not.toHaveProperty('boatName')
    expect(patch).not.toHaveProperty('depthMeters')
    expect({ ...baseProfile, ...patch }).toMatchObject({
      boatName: 'Alisio',
      depthMeters: 1.4,
      model: 'Hallberg-Rassy 340',
    })
  })

  it('marks the catamaran preset as a catamaran', () => {
    const lagoon = BOAT_PRESETS.find((preset) => preset.id === 'lagoon-42')
    expect(lagoon?.rigType).toBe('catamaran')
    expect(lagoon!.beamMeters).toBeGreaterThan(7)
  })
})
