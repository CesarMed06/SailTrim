import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  isStorageFailed,
  markStorageFailure,
  probeStorage,
  resetStorageFailure,
  safeGetItem,
  safeRemoveItem,
  safeSetItem,
  subscribeStorageFailure,
} from '../storage'

beforeEach(() => {
  localStorage.clear()
  resetStorageFailure()
})

afterEach(() => {
  vi.restoreAllMocks()
  resetStorageFailure()
})

describe('storage helpers', () => {
  it('stores, reads and removes values when storage works', () => {
    expect(safeSetItem('k', 'v')).toBe(true)
    expect(safeGetItem('k')).toBe('v')
    expect(safeRemoveItem('k')).toBe(true)
    expect(safeGetItem('k')).toBeNull()
    expect(isStorageFailed()).toBe(false)
  })

  it('flags a failed write and returns false', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    expect(safeSetItem('k', 'v')).toBe(false)
    expect(isStorageFailed()).toBe(true)
  })

  it('flags a failed read and returns null', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    expect(safeGetItem('k')).toBeNull()
    expect(isStorageFailed()).toBe(true)
  })

  it('flags a failed removal and returns false', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    expect(safeRemoveItem('k')).toBe(false)
    expect(isStorageFailed()).toBe(true)
  })

  it('notifies subscribers once when storage fails', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeStorageFailure(listener)
    markStorageFailure()
    markStorageFailure()
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
    resetStorageFailure()
    markStorageFailure()
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('probes storage without leaving leftovers', () => {
    expect(probeStorage()).toBe(true)
    expect(isStorageFailed()).toBe(false)
    expect(localStorage.getItem('sailtrim-storage-probe')).toBeNull()
  })

  it('flags the failure when the probe cannot write', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    expect(probeStorage()).toBe(false)
    expect(isStorageFailed()).toBe(true)
  })
})
