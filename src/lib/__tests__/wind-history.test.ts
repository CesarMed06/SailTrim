import { describe, expect, it } from 'vitest'
import {
  appendWindSample,
  MAX_WIND_SAMPLES,
  speedScaleMax,
  WIND_SAMPLE_INTERVAL_MS,
  windHistoryStats,
  type WindSample,
} from '../wind-history'

const sample = (time: number, speedKnots: number, direction = 45): WindSample => ({ time, speedKnots, direction })

describe('appendWindSample', () => {
  it('adds the first sample', () => {
    const next = appendWindSample([], sample(0, 10))
    expect(next).toEqual([sample(0, 10)])
  })

  it('skips readings that arrive before the sample interval', () => {
    const first = [sample(1000, 10)]
    expect(appendWindSample(first, sample(1400, 12))).toBe(first)
    expect(appendWindSample(first, sample(1000 + WIND_SAMPLE_INTERVAL_MS, 12))).toHaveLength(2)
  })

  it('drops the oldest samples once the window is full', () => {
    let samples: WindSample[] = []
    for (let i = 0; i < MAX_WIND_SAMPLES + 5; i += 1) {
      samples = appendWindSample(samples, sample(i * 1000, i))
    }
    expect(samples).toHaveLength(MAX_WIND_SAMPLES)
    expect(samples[0]?.speedKnots).toBe(5)
    expect(samples[samples.length - 1]?.speedKnots).toBe(MAX_WIND_SAMPLES + 4)
  })
})

describe('windHistoryStats', () => {
  it('returns null without samples', () => {
    expect(windHistoryStats([])).toBeNull()
  })

  it('computes the average, maximum and time span', () => {
    const stats = windHistoryStats([sample(0, 10), sample(1000, 15), sample(2000, 20)])
    expect(stats).toEqual({ averageSpeed: 15, maxSpeed: 20, durationSeconds: 2 })
  })

  it('rounds speeds to one decimal', () => {
    const stats = windHistoryStats([sample(0, 10.1), sample(1000, 10.4), sample(2000, 10.4)])
    expect(stats).toEqual({ averageSpeed: 10.3, maxSpeed: 10.4, durationSeconds: 2 })
  })
})

describe('speedScaleMax', () => {
  it('rounds up to the next five knots', () => {
    expect(speedScaleMax(12)).toBe(15)
    expect(speedScaleMax(15)).toBe(15)
    expect(speedScaleMax(16.2)).toBe(20)
  })

  it('falls back to five knots for empty or invalid speeds', () => {
    expect(speedScaleMax(0)).toBe(5)
    expect(speedScaleMax(Number.NaN)).toBe(5)
  })
})
