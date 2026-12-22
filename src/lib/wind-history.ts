export interface WindSample {
  time: number
  speedKnots: number
  direction: number
}

export interface WindHistoryStats {
  averageSpeed: number
  maxSpeed: number
  durationSeconds: number
}

export const MAX_WIND_SAMPLES = 60
export const WIND_SAMPLE_INTERVAL_MS = 1000

export function appendWindSample(
  samples: WindSample[],
  sample: WindSample,
  intervalMs: number = WIND_SAMPLE_INTERVAL_MS,
  maxSamples: number = MAX_WIND_SAMPLES,
): WindSample[] {
  const last = samples[samples.length - 1]
  if (last && sample.time - last.time < intervalMs) return samples
  const next = [...samples, sample]
  return next.length > maxSamples ? next.slice(next.length - maxSamples) : next
}

export function windHistoryStats(samples: WindSample[]): WindHistoryStats | null {
  if (samples.length === 0) return null
  let sum = 0
  let maxSpeed = 0
  for (const sample of samples) {
    sum += sample.speedKnots
    if (sample.speedKnots > maxSpeed) maxSpeed = sample.speedKnots
  }
  const first = samples[0]
  const last = samples[samples.length - 1]
  if (!first || !last) return null
  return {
    averageSpeed: Math.round((sum / samples.length) * 10) / 10,
    maxSpeed: Math.round(maxSpeed * 10) / 10,
    durationSeconds: Math.max(0, Math.round((last.time - first.time) / 1000)),
  }
}

export function speedScaleMax(maxSpeed: number): number {
  if (!Number.isFinite(maxSpeed) || maxSpeed <= 0) return 5
  return Math.ceil(maxSpeed / 5) * 5
}
