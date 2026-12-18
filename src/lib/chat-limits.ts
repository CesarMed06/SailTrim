import type { ChatEntry, ChatTone } from './chat'

export interface Conversation {
  id: string
  title: string
  messages: ChatEntry[]
  tone: ChatTone
  diagnostic: boolean
  createdAt: number
  updatedAt: number
  pinned: boolean
}

export const MAX_CHATS = 40
export const MAX_MESSAGES_PER_CHAT = 60
export const MAX_HISTORY_BYTES = 1_200_000

export interface HistoryLimitResult {
  chats: Conversation[]
  droppedChats: number
  droppedMessages: number
  droppedImages: number
}

export function utf8Bytes(text: string): number {
  return new TextEncoder().encode(text).length
}

export function trimChats(chats: Conversation[]): Conversation[] {
  if (chats.length <= MAX_CHATS) return chats
  const pinned = chats.filter((c) => c.pinned)
  const rest = chats
    .filter((c) => !c.pinned)
    .sort((a, b) => b.updatedAt - a.updatedAt)
  const keep = new Set([...pinned, ...rest].slice(0, MAX_CHATS).map((c) => c.id))
  return chats.filter((c) => keep.has(c.id))
}

function oldestChat(pool: Conversation[]): Conversation {
  return pool.reduce((oldest, chat) => (chat.updatedAt < oldest.updatedAt ? chat : oldest))
}

export function enforceHistoryLimits(
  chats: Conversation[],
  activeId: string | null = null,
): HistoryLimitResult {
  let droppedChats = 0
  let droppedMessages = 0
  let droppedImages = 0
  let next = chats

  const cappedMessages = next.map((chat) => {
    if (chat.messages.length <= MAX_MESSAGES_PER_CHAT) return chat
    droppedMessages += chat.messages.length - MAX_MESSAGES_PER_CHAT
    return { ...chat, messages: chat.messages.slice(-MAX_MESSAGES_PER_CHAT) }
  })
  if (droppedMessages > 0) next = cappedMessages

  const cappedChats = trimChats(next)
  if (cappedChats !== next) {
    droppedChats += next.length - cappedChats.length
    next = cappedChats
  }

  let bytes = utf8Bytes(JSON.stringify(next))

  while (bytes > MAX_HISTORY_BYTES) {
    const sorted = [...next].sort((a, b) => a.updatedAt - b.updatedAt)
    let stripped = false
    for (const chat of sorted) {
      const index = chat.messages.findIndex((m) => m.images && m.images.length > 0)
      if (index === -1) continue
      const msg = chat.messages[index]
      if (!msg) continue
      const withoutImages: ChatEntry = { ...msg, images: undefined }
      const keepsText = withoutImages.content.trim().length > 0
      const messages = keepsText
        ? chat.messages.map((m, i) => (i === index ? withoutImages : m))
        : chat.messages.filter((_, i) => i !== index)
      if (!keepsText) droppedMessages += 1
      droppedImages += 1
      next = next.map((c) => (c.id === chat.id ? { ...c, messages } : c))
      stripped = true
      bytes = utf8Bytes(JSON.stringify(next))
      break
    }
    if (stripped) continue

    if (next.length > 1) {
      const victims = next.filter((c) => !c.pinned && c.id !== activeId)
      if (victims.length > 0) {
        const victim = oldestChat(victims)
        next = next.filter((c) => c.id !== victim.id)
        droppedChats += 1
        bytes = utf8Bytes(JSON.stringify(next))
        continue
      }
    }

    const trimmable = next.filter((c) => c.messages.length > 1)
    if (trimmable.length === 0) break
    const victim = trimmable.reduce((best, chat) => {
      if (chat.messages.length !== best.messages.length) {
        return chat.messages.length > best.messages.length ? chat : best
      }
      return chat.updatedAt < best.updatedAt ? chat : best
    })
    droppedMessages += 1
    next = next.map((c) => (c.id === victim.id ? { ...c, messages: c.messages.slice(1) } : c))
    bytes = utf8Bytes(JSON.stringify(next))
  }

  const changed = droppedChats > 0 || droppedMessages > 0 || droppedImages > 0
  return { chats: changed ? next : chats, droppedChats, droppedMessages, droppedImages }
}
