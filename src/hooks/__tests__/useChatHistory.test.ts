import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { isStorageFailed, resetStorageFailure } from '../../lib/storage'
import {
  MAX_CHATS,
  MAX_HISTORY_BYTES,
  MAX_MESSAGES_PER_CHAT,
  trimChats,
  useChatHistory,
  type Conversation,
} from '../useChatHistory'
import type { ChatEntry } from '../../lib/chat'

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

  it('keeps only the newest messages of a long chat and flags the trim', async () => {
    const messages: ChatEntry[] = Array.from({ length: MAX_MESSAGES_PER_CHAT + 4 }, (_, i) => ({
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `msg-${i}`,
    }))
    localStorage.setItem('sailtrim-chats', JSON.stringify([{ ...chat('long', 1), messages }]))

    const { result } = renderHook(() => useChatHistory())

    await waitFor(() => expect(result.current.chats[0]?.messages).toHaveLength(MAX_MESSAGES_PER_CHAT))
    expect(result.current.limitsTrimmed).toBe(true)
    expect(result.current.storageTrimmed).toBe(false)
    expect(result.current.chats[0]?.messages[0]?.content).toBe('msg-4')
    const stored = JSON.parse(localStorage.getItem('sailtrim-chats') ?? '[]') as Conversation[]
    expect(stored[0]?.messages).toHaveLength(MAX_MESSAGES_PER_CHAT)
  })

  it('strips images from the oldest messages when the history is too heavy', async () => {
    const img = `data:image/jpeg;base64,${'A'.repeat(500_000)}`
    const messages: ChatEntry[] = [0, 1, 2].map((i) => ({
      role: 'user',
      content: `foto ${i}`,
      images: [img],
    }))
    localStorage.setItem('sailtrim-chats', JSON.stringify([{ ...chat('heavy', 1), messages }]))

    const { result } = renderHook(() => useChatHistory())

    await waitFor(() => expect(result.current.limitsTrimmed).toBe(true))
    const kept = result.current.chats[0]?.messages ?? []
    expect(kept.map((m) => m.images)).toEqual([undefined, [img], [img]])
    expect(JSON.stringify(result.current.chats).length).toBeLessThanOrEqual(MAX_HISTORY_BYTES)
  })

  it('drops the oldest unpinned chat when the text alone is over the limit', async () => {
    const huge = 'x'.repeat(400_000)
    const old: Conversation = {
      ...chat('old', 1),
      messages: [1, 2, 3, 4].map((i) => ({ role: 'user' as const, content: `${i}${huge}` })),
    }
    localStorage.setItem('sailtrim-chats', JSON.stringify([old, chat('fresh', 2)]))

    const { result } = renderHook(() => useChatHistory())

    await waitFor(() => expect(result.current.chats.map((c) => c.id)).toEqual(['fresh']))
    expect(result.current.limitsTrimmed).toBe(true)
  })

  it('does not flag the limits for a normal history', async () => {
    localStorage.setItem(
      'sailtrim-chats',
      JSON.stringify([{ ...chat('normal', 1), messages: [{ role: 'user', content: 'hola' }] }]),
    )

    const { result } = renderHook(() => useChatHistory())

    await waitFor(() => expect(result.current.chats).toHaveLength(1))
    expect(result.current.limitsTrimmed).toBe(false)
    expect(result.current.storageTrimmed).toBe(false)
  })

  it('removes draft entries for chats that no longer exist', async () => {
    localStorage.setItem('sailtrim-chats', JSON.stringify([chat('kept', 1)]))
    localStorage.setItem('sailtrim_draft_kept', JSON.stringify({ input: 'a', images: [] }))
    localStorage.setItem('sailtrim_draft_gone', JSON.stringify({ input: 'b', images: [] }))
    localStorage.setItem('sailtrim_draft_new', JSON.stringify({ input: 'c', images: [] }))

    const { result } = renderHook(() => useChatHistory())

    await waitFor(() => expect(localStorage.getItem('sailtrim_draft_gone')).toBeNull())
    expect(localStorage.getItem('sailtrim_draft_kept')).not.toBeNull()
    expect(localStorage.getItem('sailtrim_draft_new')).not.toBeNull()
    expect(result.current.chats).toHaveLength(1)
  })
})
