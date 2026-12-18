import { useState, useEffect, useCallback, useMemo } from 'react'
import type { ChatEntry, ChatTone } from '../lib/chat'
import { markStorageFailure, safeGetItem, safeRemoveItem, safeSetItem } from '../lib/storage'
import { enforceHistoryLimits, type Conversation } from '../lib/chat-limits'
import { pruneDrafts } from '../lib/drafts'

export type { Conversation } from '../lib/chat-limits'
export {
  MAX_CHATS,
  MAX_HISTORY_BYTES,
  MAX_MESSAGES_PER_CHAT,
  enforceHistoryLimits,
  trimChats,
} from '../lib/chat-limits'

const STORAGE_KEY = 'sailtrim-chats'
const ACTIVE_KEY = 'sailtrim-active-chat'

function loadConversations(): Conversation[] {
  try {
    const raw = safeGetItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (c: unknown) =>
        typeof c === 'object' &&
        c !== null &&
        typeof (c as Conversation).id === 'string' &&
        Array.isArray((c as Conversation).messages),
    )
  } catch {
    return []
  }
}

function saveConversations(chats: Conversation[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chats))
    return true
  } catch {
    return false
  }
}

function oldestUnpinned(chats: Conversation[]): Conversation | undefined {
  return chats
    .filter((c) => !c.pinned)
    .sort((a, b) => a.updatedAt - b.updatedAt)[0]
}

function loadActiveId(): string | null {
  try {
    return safeGetItem(ACTIVE_KEY) || null
  } catch {
    return null
  }
}

function saveActiveId(id: string | null) {
  try {
    if (id) {
      safeSetItem(ACTIVE_KEY, id)
    } else {
      safeRemoveItem(ACTIVE_KEY)
    }
  } catch {
  }
}

let uidCounter = Date.now()
function generateId(): string {
  return `chat-${(++uidCounter).toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function autoTitle(messages: ChatEntry[]): string {
  const firstUser = messages.find((m) => m.role === 'user')
  if (!firstUser) return ''
  return firstUser.content.slice(0, 60).replace(/\n/g, ' ').trim()
}

export function useChatHistory() {
  const [chats, setChats] = useState<Conversation[]>(() => loadConversations())
  const [activeId, setActiveId] = useState<string | null>(() => loadActiveId())
  const [storageTrimmed, setStorageTrimmed] = useState(false)
  const [limitsTrimmed, setLimitsTrimmed] = useState(false)

  useEffect(() => {
    const limited = enforceHistoryLimits(chats, activeId)
    let next = limited.chats
    let saved = saveConversations(next)
    let evicted = false
    while (!saved) {
      const victim = oldestUnpinned(next)
      if (!victim) break
      next = next.filter((c) => c.id !== victim.id)
      evicted = true
      saved = saveConversations(next)
    }
    if (!saved) markStorageFailure()
    if (evicted && saved) setStorageTrimmed(true)
    if (
      saved &&
      (limited.droppedChats > 0 || limited.droppedMessages > 0 || limited.droppedImages > 0)
    ) {
      setLimitsTrimmed(true)
    }
    pruneDrafts({ allowedIds: ['new', ...next.map((c) => c.id)] })
    if (next !== chats) setChats(next)
  }, [chats, activeId])

  useEffect(() => {
    saveActiveId(activeId)
  }, [activeId])

  const sortedChats = useMemo(() => {
    return [...chats].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1
      return b.updatedAt - a.updatedAt
    })
  }, [chats])

  const activeChat = useMemo(() => {
    if (!activeId) return null
    return chats.find((c) => c.id === activeId) || null
  }, [chats, activeId])

  const createChat = useCallback(
    (tone: ChatTone = 'casual', diagnostic: boolean = false): string => {
      const id = generateId()
      const now = Date.now()
      const chat: Conversation = {
        id,
        title: '',
        messages: [],
        tone,
        diagnostic,
        createdAt: now,
        updatedAt: now,
        pinned: false,
      }
      setChats((prev) => [...prev, chat])
      setActiveId(id)
      return id
    },
    [],
  )

  const updateMessages = useCallback(
    (id: string, messages: ChatEntry[]) => {
      setChats((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c
          const title = c.title || autoTitle(messages)
          return { ...c, messages, title, updatedAt: Date.now() }
        }),
      )
    },
    [],
  )

  const deleteChat = useCallback((id: string) => {
    setChats((prev) => prev.filter((c) => c.id !== id))
    setActiveId((current) => {
      if (current !== id) return current
      const remaining = chats.filter((c) => c.id !== id)
      return remaining[0]?.id ?? null
    })
  }, [chats])

  const clearAllChats = useCallback(() => {
    setChats([])
    setActiveId(null)
  }, [])

  const pinChat = useCallback((id: string) => {
    setChats((prev) =>
      prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)),
    )
  }, [])

  const renameChat = useCallback((id: string, title: string) => {
    setChats((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title } : c)),
    )
  }, [])

  const exportChat = useCallback((id: string): string | null => {
    const chat = chats.find((c) => c.id === id)
    if (!chat || chat.messages.length === 0) return null
    const lines: string[] = []
    lines.push(`=== ${chat.title || 'SailTrim Chat'} ===`)
    lines.push(`Date: ${new Date(chat.updatedAt).toLocaleString()}`)
    lines.push('')
    for (const msg of chat.messages) {
      const label = msg.role === 'user' ? 'You' : 'Skipper'
      lines.push(`[${label}] ${msg.content}`)
      lines.push('')
    }
    return lines.join('\n')
  }, [chats])

  const clearChat = useCallback((id: string) => {
    setChats((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, messages: [], title: '', updatedAt: Date.now() } : c,
      ),
    )
  }, [])

  const updateSettings = useCallback(
    (id: string, settings: { tone?: ChatTone; diagnostic?: boolean }) => {
      setChats((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...settings, updatedAt: Date.now() } : c)),
      )
    },
    [],
  )

  const hasAnyChats = chats.length > 0

  return {
    chats: sortedChats,
    activeChat,
    activeId,
    hasAnyChats,
    storageTrimmed,
    limitsTrimmed,
    createChat,
    updateMessages,
    deleteChat,
    clearAllChats,
    clearChat,
    updateSettings,
    pinChat,
    renameChat,
    exportChat,
    setActiveId,
    setChats,
  }
}
