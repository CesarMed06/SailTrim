import { getMaxImages, isValidDataUrl } from './image-utils'
import { safeGetItem, safeRemoveItem, safeSetItem } from './storage'
import { utf8Bytes } from './chat-limits'

const DRAFT_PREFIX = 'sailtrim_draft_'

export const MAX_MESSAGE_CHARS = 4000
export const MAX_DRAFTS = 10
export const MAX_DRAFT_BYTES = 500_000
export const MAX_DRAFTS_BYTES = 800_000

export interface ChatDraft {
  input: string
  images: string[]
  updatedAt: number
}

export function draftKey(chatId: string | null): string {
  return `${DRAFT_PREFIX}${chatId ?? 'new'}`
}

export function draftBytes(draft: ChatDraft): number {
  return utf8Bytes(JSON.stringify(draft))
}

export function sanitizeDraft(value: unknown): ChatDraft | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  const input = typeof record.input === 'string' ? record.input.slice(0, MAX_MESSAGE_CHARS) : ''
  const images = (Array.isArray(record.images) ? record.images : [])
    .filter((img): img is string => typeof img === 'string' && isValidDataUrl(img))
    .slice(0, getMaxImages())
  const updatedAt =
    typeof record.updatedAt === 'number' && Number.isFinite(record.updatedAt) ? record.updatedAt : 0
  const draft: ChatDraft = { input, images, updatedAt }
  while (images.length > 0 && draftBytes(draft) > MAX_DRAFT_BYTES) {
    images.pop()
  }
  if (!input.trim() && images.length === 0) return null
  if (draftBytes(draft) > MAX_DRAFT_BYTES) return null
  return draft
}

export function loadDraft(chatId: string | null): ChatDraft | null {
  const key = draftKey(chatId)
  const raw = safeGetItem(key)
  if (!raw) return null
  try {
    const draft = sanitizeDraft(JSON.parse(raw))
    if (draft) return draft
  } catch {
  }
  safeRemoveItem(key)
  return null
}

export function saveDraft(chatId: string | null, input: string, images: string[]): boolean {
  const key = draftKey(chatId)
  const draft = sanitizeDraft({
    input: input.slice(0, MAX_MESSAGE_CHARS),
    images,
    updatedAt: Date.now(),
  })
  if (!draft) {
    safeRemoveItem(key)
    return true
  }
  if (!safeSetItem(key, JSON.stringify(draft))) return false
  pruneDrafts({ keepChatId: chatId })
  return true
}

export function removeDraft(chatId: string | null): void {
  safeRemoveItem(draftKey(chatId))
}

interface DraftEntry {
  key: string
  chatId: string
  updatedAt: number
  bytes: number
}

function readDraftEntries(): DraftEntry[] {
  const entries: DraftEntry[] = []
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i)
      if (!key || !key.startsWith(DRAFT_PREFIX)) continue
      const raw = localStorage.getItem(key)
      if (!raw) continue
      let updatedAt = 0
      try {
        const parsed = JSON.parse(raw) as { updatedAt?: unknown }
        if (typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)) {
          updatedAt = parsed.updatedAt
        }
      } catch {
      }
      entries.push({
        key,
        chatId: key.slice(DRAFT_PREFIX.length),
        updatedAt,
        bytes: utf8Bytes(raw),
      })
    }
  } catch {
  }
  return entries
}

export function pruneDrafts(
  options: { keepChatId?: string | null; allowedIds?: Iterable<string> } = {},
): number {
  const entries = readDraftEntries()
  if (entries.length === 0) return 0
  const allowed = options.allowedIds ? new Set(options.allowedIds) : null
  const keepKey = options.keepChatId !== undefined ? draftKey(options.keepChatId) : null
  let removed = 0
  let live = entries
  if (allowed) {
    live = []
    for (const entry of entries) {
      if (entry.key !== keepKey && !allowed.has(entry.chatId)) {
        safeRemoveItem(entry.key)
        removed += 1
      } else {
        live.push(entry)
      }
    }
  }
  live.sort((a, b) => a.updatedAt - b.updatedAt)
  let totalBytes = live.reduce((sum, entry) => sum + entry.bytes, 0)
  for (const entry of live) {
    if (live.length <= MAX_DRAFTS && totalBytes <= MAX_DRAFTS_BYTES) break
    if (entry.key === keepKey) continue
    safeRemoveItem(entry.key)
    live = live.filter((item) => item.key !== entry.key)
    totalBytes -= entry.bytes
    removed += 1
  }
  return removed
}
