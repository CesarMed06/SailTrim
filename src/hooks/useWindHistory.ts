import { useEffect, useRef, useState } from 'react'
import { appendWindSample, type WindSample } from '../lib/wind-history'

interface WindReading {
  speedKnots: number
  direction: number
}

export function useWindHistory(wind: WindReading | null, active: boolean): WindSample[] {
  const [samples, setSamples] = useState<WindSample[]>([])
  const wasActiveRef = useRef(false)

  useEffect(() => {
    if (!active || wind === null) {
      wasActiveRef.current = false
      if (wind === null) {
        setSamples((prev) => (prev.length > 0 ? [] : prev))
      }
      return
    }
    const time = Date.now()
    const speedKnots = wind.speedKnots
    const direction = wind.direction
    setSamples((prev) => {
      const base = wasActiveRef.current ? prev : []
      return appendWindSample(base, { time, speedKnots, direction })
    })
    wasActiveRef.current = true
  }, [wind, active])

  return samples
}
