import type { BoatProfile, HullMaterial, RigType } from '../hooks/useBoatProfile'

export interface BoatPreset {
  id: string
  model: string
  lengthMeters: number
  beamMeters: number
  draftMeters: number
  rigType: RigType
  hullMaterial: HullMaterial
  year: number
}

export const BOAT_PRESETS: readonly BoatPreset[] = [
  {
    id: 'bavaria-34',
    model: 'Bavaria 34',
    lengthMeters: 10.85,
    beamMeters: 3.48,
    draftMeters: 1.85,
    rigType: 'sloop',
    hullMaterial: 'fiberglass',
    year: 1999,
  },
  {
    id: 'hallberg-rassy-340',
    model: 'Hallberg-Rassy 340',
    lengthMeters: 10.95,
    beamMeters: 3.47,
    draftMeters: 1.9,
    rigType: 'sloop',
    hullMaterial: 'fiberglass',
    year: 2017,
  },
  {
    id: 'sun-odyssey-349',
    model: 'Jeanneau Sun Odyssey 349',
    lengthMeters: 10.34,
    beamMeters: 3.44,
    draftMeters: 1.98,
    rigType: 'sloop',
    hullMaterial: 'fiberglass',
    year: 2014,
  },
  {
    id: 'oceanis-38-1',
    model: 'Beneteau Oceanis 38.1',
    lengthMeters: 11.8,
    beamMeters: 3.99,
    draftMeters: 2.09,
    rigType: 'sloop',
    hullMaterial: 'fiberglass',
    year: 2015,
  },
  {
    id: 'lagoon-42',
    model: 'Lagoon 42',
    lengthMeters: 12.8,
    beamMeters: 7.7,
    draftMeters: 1.25,
    rigType: 'catamaran',
    hullMaterial: 'fiberglass',
    year: 2016,
  },
]

export function applyBoatPreset(preset: BoatPreset): Partial<BoatProfile> {
  return {
    model: preset.model,
    lengthMeters: preset.lengthMeters,
    beamMeters: preset.beamMeters,
    draftMeters: preset.draftMeters,
    rigType: preset.rigType,
    rigTypeOther: '',
    hullMaterial: preset.hullMaterial,
    hullMaterialOther: '',
    year: preset.year,
  }
}
