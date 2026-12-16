import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { isStorageFailed, resetStorageFailure } from '../../lib/storage'
import { MAX_CHATS, trimChats, useChatHistory, type Conversation } from '../useChatHistory'

const chat = (id: string, updatedAt: number, pinned = false): Conversation => ({
  id,
  title: id,
  messages: [],
  tone: 'casual',
  diagnostic: false,
  createdAt: updatedAt,
  updatedAt,
  pinned,
})

beforeEach(() => {
  localStorage.clear()
  resetStorageFailure()
})

afterEach(() => {
  vi.restoreAllMocks()
  resetStorageFailure()
})

describe('trimChats', () => {
  it('keeps every chat when under the limit', () => {
    expect(trimChats([chat('a', 1), chat('b', 2)])).toHaveLength(2)
  })

  it('keeps the newest chats and drops the oldest', () => {
    const chats = Array.from({ length: MAX_CHATS + 5 }, (_, i) => chat(`c${i}`, i))
    const kept = trimChats(chats).map((c) => c.id)
    expect(kept).toHaveLength(MAX_CHATS)
    expect(kept).not.toContain('c0')
    expect(kept).toContain(`c${MAX_CHATS + 4}`)
  })

  it('never drops a pinned chat', () => {
    const chats = [chat('old-pin', 0, true), ...Array.from({ length: MAX_CHATS }, (_, i) => chat(`c${i}`, i + 1))]
    expect(trimChats(chats).map((c) => c.id)).toContain('old-pin')
  })
})

describe('useChatHistory storage', () => {
  it('drops the oldest unpinned chat when a save fails and keeps working', async () => {
    localStorage.setItem('sailtrim-chats', JSON.stringify([chat('old', 1), chat('pinned', 2, true)]))
    const original = Storage.prototype.setItem
    let failures = 1
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === 'sailtrim-chats' && failures > 0) {
        failures -= 1
        throw new DOMException('full', 'QuotaExceededError')
      }
      return original.call(this, key, value)
    })

    const { result } = renderHook(() => useChatHistory())

    await waitFor(() => expect(result.current.chats.map((c) => c.id)).toEqual(['pinned']))
    expect(result.current.storageTrimmed).toBe(true)
    expect(isStorageFailed()).toBe(false)
    const stored = JSON.parse(localStorage.getItem('sailtrim-chats') ?? '[]') as { id: string }[]
    expect(stored.map((c) => c.id)).toEqual(['pinned'])
  })

  it('flags the storage failure when no chat can be evicted', async () => {
    localStorage.setItem('sailtrim-chats', JSON.stringify([chat('pinned', 1, true)]))
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })

    const { result } = renderHook(() => useChatHistory())

    await waitFor(() => expect(isStorageFailed()).toBe(true))
    expect(result.current.storageTrimmed).toBe(false)
  })
})
