import { beforeEach, describe, expect, it } from 'vitest'
import {
  MAX_DRAFT_BYTES,
  MAX_DRAFTS,
  MAX_DRAFTS_BYTES,
  MAX_MESSAGE_CHARS,
  draftBytes,
  draftKey,
  loadDraft,
  pruneDrafts,
  removeDraft,
  sanitizeDraft,
  saveDraft,
} from '../drafts'

const image = (size: number) => `data:image/jpeg;base64,${'A'.repeat(size)}`

const draftKeys = () => Object.keys(localStorage).filter((key) => key.startsWith('sailtrim_draft_'))

beforeEach(() => {
  localStorage.clear()
})

describe('sanitizeDraft', () => {
  it('returns null for empty or invalid drafts', () => {
    expect(sanitizeDraft({ input: '   ', images: [] })).toBeNull()
    expect(sanitizeDraft(null)).toBeNull()
    expect(sanitizeDraft('texto')).toBeNull()
  })

  it('cuts the text to the message limit and drops invalid images', () => {
    const draft = sanitizeDraft({
      input: 'x'.repeat(MAX_MESSAGE_CHARS + 50),
      images: ['not-an-image', image(10), 42],
    })
    expect(draft?.input).toHaveLength(MAX_MESSAGE_CHARS)
    expect(draft?.images).toEqual([image(10)])
  })

  it('drops images until the draft fits the weight limit', () => {
    const draft = sanitizeDraft({
      input: 'hola',
      images: [image(400_000), image(400_000)],
    })
    expect(draft?.images).toHaveLength(1)
    expect(draft && draftBytes(draft)).toBeLessThanOrEqual(MAX_DRAFT_BYTES)
  })
})

describe('drafts storage', () => {
  it('saves and loads a draft for a chat', () => {
    expect(saveDraft('chat-1', 'media frase', [image(20)])).toBe(true)
    const draft = loadDraft('chat-1')
    expect(draft?.input).toBe('media frase')
    expect(draft?.images).toEqual([image(20)])
    expect(draft?.updatedAt).toBeTypeOf('number')
  })

  it('removes the key when the draft is empty and on removeDraft', () => {
    saveDraft('chat-2', 'algo', [])
    saveDraft('chat-2', '   ', [])
    expect(localStorage.getItem(draftKey('chat-2'))).toBeNull()
    saveDraft('chat-2', 'otra cosa', [])
    removeDraft('chat-2')
    expect(localStorage.getItem(draftKey('chat-2'))).toBeNull()
  })

  it('removes a corrupt draft on load', () => {
    localStorage.setItem(draftKey('chat-3'), '{bad')
    expect(loadDraft('chat-3')).toBeNull()
    expect(localStorage.getItem(draftKey('chat-3'))).toBeNull()
  })

  it('prunes drafts of chats that no longer exist', () => {
    saveDraft('keep', 'a', [])
    saveDraft('ghost', 'b', [])
    saveDraft(null, 'c', [])
    const removed = pruneDrafts({ allowedIds: ['new', 'keep'] })
    expect(removed).toBe(1)
    expect(localStorage.getItem(draftKey('ghost'))).toBeNull()
    expect(localStorage.getItem(draftKey('keep'))).not.toBeNull()
    expect(localStorage.getItem(draftKey(null))).not.toBeNull()
  })

  it('keeps at most the newest drafts and respects the total weight', () => {
    for (let i = 0; i < MAX_DRAFTS + 3; i += 1) {
      localStorage.setItem(
        draftKey(`c${i}`),
        JSON.stringify({ input: `d${i}`, images: [], updatedAt: i + 1 }),
      )
    }
    pruneDrafts()
    expect(draftKeys()).toHaveLength(MAX_DRAFTS)
    expect(localStorage.getItem(draftKey('c0'))).toBeNull()
    expect(localStorage.getItem(draftKey(`c${MAX_DRAFTS + 2}`))).not.toBeNull()

    localStorage.clear()
    const heavy = image(Math.floor(MAX_DRAFT_BYTES * 0.9))
    localStorage.setItem(
      draftKey('old-heavy'),
      JSON.stringify({ input: 'a', images: [heavy], updatedAt: 1 }),
    )
    localStorage.setItem(
      draftKey('new-heavy'),
      JSON.stringify({ input: 'b', images: [heavy], updatedAt: 2 }),
    )
    expect(draftBytes({ input: 'a', images: [heavy], updatedAt: 1 }) * 2).toBeGreaterThan(MAX_DRAFTS_BYTES)
    pruneDrafts()
    expect(localStorage.getItem(draftKey('old-heavy'))).toBeNull()
    expect(localStorage.getItem(draftKey('new-heavy'))).not.toBeNull()
  })

  it('never removes the draft being saved', () => {
    for (let i = 0; i < MAX_DRAFTS; i += 1) {
      localStorage.setItem(
        draftKey(`c${i}`),
        JSON.stringify({ input: `d${i}`, images: [], updatedAt: i + 1 }),
      )
    }
    localStorage.setItem(
      draftKey('keep'),
      JSON.stringify({ input: 'nuevo', images: [], updatedAt: 0 }),
    )
    pruneDrafts({ keepChatId: 'keep' })
    expect(localStorage.getItem(draftKey('keep'))).not.toBeNull()
    expect(draftKeys()).toHaveLength(MAX_DRAFTS)
  })
})
