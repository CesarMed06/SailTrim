import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { MAX_WIND_SAMPLES } from '../../lib/wind-history'
import { useWindHistory } from '../useWindHistory'

const wind = (speedKnots: number, direction = 45) => ({ speedKnots, direction })

afterEach(() => {
  vi.useRealTimers()
})

describe('useWindHistory', () => {
  it('records at most one sample per second', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const { result, rerender } = renderHook(({ reading }) => useWindHistory(reading, true), {
      initialProps: { reading: wind(10) },
    })
    expect(result.current).toHaveLength(1)

    act(() => {
      vi.advanceTimersByTime(400)
    })
    rerender({ reading: wind(11) })
    expect(result.current).toHaveLength(1)

    act(() => {
      vi.advanceTimersByTime(600)
    })
    rerender({ reading: wind(12) })
    expect(result.current).toHaveLength(2)
    expect(result.current[1]?.speedKnots).toBe(12)
  })

  it('keeps the newest samples up to the limit', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const { result, rerender } = renderHook(({ reading }) => useWindHistory(reading, true), {
      initialProps: { reading: wind(0) },
    })
    for (let i = 1; i <= MAX_WIND_SAMPLES + 4; i += 1) {
      act(() => {
        vi.advanceTimersByTime(1000)
      })
      rerender({ reading: wind(i) })
    }
    expect(result.current).toHaveLength(MAX_WIND_SAMPLES)
    expect(result.current[0]?.speedKnots).toBe(5)
    expect(result.current[result.current.length - 1]?.speedKnots).toBe(MAX_WIND_SAMPLES + 4)
  })

  it('clears the history when the live feed drops', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const { result, rerender } = renderHook(
      ({ reading }: { reading: { speedKnots: number; direction: number } | null }) =>
        useWindHistory(reading, true),
      { initialProps: { reading: wind(10) as { speedKnots: number; direction: number } | null } },
    )
    expect(result.current).toHaveLength(1)

    rerender({ reading: null })
    expect(result.current).toHaveLength(0)
  })

  it('freezes samples while paused and starts a fresh window on restart', () => {
    vi.useFakeTimers()
    vi.setSystemTime(0)
    const { result, rerender } = renderHook(
      ({ reading, active }: { reading: { speedKnots: number; direction: number }; active: boolean }) =>
        useWindHistory(reading, active),
      { initialProps: { reading: wind(10), active: true } },
    )
    act(() => {
      vi.advanceTimersByTime(1000)
    })
    rerender({ reading: wind(11), active: true })
    expect(result.current).toHaveLength(2)

    rerender({ reading: wind(12), active: false })
    expect(result.current).toHaveLength(2)

    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    rerender({ reading: wind(13), active: true })
    expect(result.current).toHaveLength(1)
    expect(result.current[0]?.speedKnots).toBe(13)
  })
})
