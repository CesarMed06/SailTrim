import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { BeaufortForce, BoatType, DouglasScale, ExperienceLevel, TrimConditions, WindAngle, WindSide } from '../types'
import { TrimContext, type LiveWind, type TrimMode } from './trim-context'
import { safeGetItem, safeSetItem } from '../lib/storage'

const CONDITIONS_KEY = 'sailtrim-conditions'

const DEFAULT_CONDITIONS: TrimConditions = {
  boatType: 'monohull',
  windForce: 3,
  windAngle: 45,
  windSide: 'starboard',
  experience: 'intermediate',
  seaState: undefined,
}

function loadConditions(): TrimConditions {
  try {
    const raw = safeGetItem(CONDITIONS_KEY)
    if (!raw) return DEFAULT_CONDITIONS
    const stored = JSON.parse(raw) as Partial<TrimConditions>
    return {
      boatType: stored.boatType ?? DEFAULT_CONDITIONS.boatType,
      windAngle: stored.windAngle ?? DEFAULT_CONDITIONS.windAngle,
      windSide: stored.windSide === 'port' ? 'port' : DEFAULT_CONDITIONS.windSide,
      experience: stored.experience ?? DEFAULT_CONDITIONS.experience,
      windForce: typeof stored.windForce === 'number' && stored.windForce >= 0 && stored.windForce <= 12
        ? (stored.windForce as BeaufortForce)
        : DEFAULT_CONDITIONS.windForce,
      seaState: typeof stored.seaState === 'number' && stored.seaState >= 0 && stored.seaState <= 9
        ? (stored.seaState as DouglasScale)
        : undefined,
      boatSpeedKnots: typeof stored.boatSpeedKnots === 'number' && stored.boatSpeedKnots >= 0
        ? stored.boatSpeedKnots
        : null,
    }
  } catch {
    return DEFAULT_CONDITIONS
  }
}

export function TrimProvider({ children }: { children: ReactNode }) {
  const [conditions, setConditions] = useState<TrimConditions>(loadConditions)
  const [mode, setMode] = useState<TrimMode>('manual')
  const [liveWind, setLiveWind] = useState<LiveWind | null>(null)

  useEffect(() => {
    try {
      safeSetItem(CONDITIONS_KEY, JSON.stringify(conditions))
    } catch {
    }
  }, [conditions])

  const setWindAngle = useCallback((windAngle: WindAngle) => {
    setConditions((prev) => ({ ...prev, windAngle }))
  }, [])

  const setWindSide = useCallback((windSide: WindSide) => {
    setConditions((prev) => ({ ...prev, windSide }))
  }, [])

  const setBoatType = useCallback((boatType: BoatType) => {
    setConditions((prev) => ({ ...prev, boatType }))
  }, [])

  const setWindForce = useCallback((windForce: BeaufortForce) => {
    setConditions((prev) => ({ ...prev, windForce }))
  }, [])

  const setExperience = useCallback((experience: ExperienceLevel) => {
    setConditions((prev) => ({ ...prev, experience }))
  }, [])

  const setSeaState = useCallback((seaState?: DouglasScale) => {
    setConditions((prev) => ({ ...prev, seaState }))
  }, [])

  const setBoatSpeed = useCallback((boatSpeedKnots: number | null) => {
    setConditions((prev) => ({ ...prev, boatSpeedKnots }))
  }, [])

  return (
    <TrimContext.Provider
      value={{
        conditions,
        setWindAngle,
        setWindSide,
        setBoatType,
        setWindForce,
        setExperience,
        setSeaState,
        setBoatSpeed,
        mode,
        setMode,
        liveWind,
        setLiveWind,
      }}
    >
      {children}
    </TrimContext.Provider>
  )
}
