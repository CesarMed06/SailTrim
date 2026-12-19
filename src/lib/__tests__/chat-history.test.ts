import { describe, expect, it } from 'vitest'
import { buildHistoryMessages, HISTORY_WINDOW, IMAGES_WINDOW, type ChatEntry } from '../chat'
import { MAX_IMAGE_BYTES } from '../image-utils'

const user = (content: string, images?: string[]): ChatEntry => ({ role: 'user', content, images })
const bot = (content: string): ChatEntry => ({ role: 'assistant', content })
const photo = (n: number) => `data:image/jpeg;base64,PHOTO${n}`

describe('buildHistoryMessages', () => {
  it('keeps short conversations intact', () => {
    expect(buildHistoryMessages([user('hola'), bot('respuesta'), user('gracias')])).toHaveLength(3)
  })

  it('only sends the most recent turns of a long conversation', () => {
    const history: ChatEntry[] = []
    for (let i = 0; i < 30; i += 1) {
      history.push(i % 2 === 0 ? user(`pregunta ${i}`) : bot(`respuesta ${i}`))
    }
    const messages = buildHistoryMessages(history)
    expect(messages).toHaveLength(HISTORY_WINDOW)
    expect(messages[0]?.role).toBe('user')
    expect(messages.at(-1)?.parts[0]).toEqual({ text: 'respuesta 29' })
  })

  it('drops the images of all but the latest photo messages', () => {
    const history = [
      user('foto 1', [photo(1)]),
      bot('ok'),
      user('foto 2', [photo(2)]),
      bot('ok'),
      user('foto 3', [photo(3)]),
      bot('ok'),
      user('foto 4', [photo(4)]),
    ]
    const messages = buildHistoryMessages(history)
    const withImages = messages.filter((m) => m.parts.some((p) => 'inlineData' in p))
    expect(withImages).toHaveLength(IMAGES_WINDOW)
    expect(messages.at(-1)?.parts.filter((p) => 'inlineData' in p)).toHaveLength(1)
  })

  it('drops images that are not valid data URLs', () => {
    const messages = buildHistoryMessages([
      user('foto', ['https://example.com/photo.jpg', 'data:image/gif;base64,AAAA', photo(1)]),
    ])
    const inline = messages[0]?.parts.filter((p) => 'inlineData' in p) ?? []
    expect(inline).toHaveLength(1)
    expect(messages[0]?.parts.at(-1)).toEqual({ text: 'foto' })
  })

  it('drops images heavier than the size limit but keeps the text', () => {
    const payload = 'A'.repeat(Math.ceil(((MAX_IMAGE_BYTES + 3) * 4) / 3))
    const heavy = `data:image/jpeg;base64,${payload}`
    const messages = buildHistoryMessages([user('foto grande', [heavy])])
    expect(messages[0]?.parts.some((p) => 'inlineData' in p)).toBe(false)
    expect(messages[0]?.parts).toEqual([{ text: 'foto grande' }])
  })

  it('sends at most three images from one message', () => {
    const messages = buildHistoryMessages([
      user('fotos', [photo(1), photo(2), photo(3), photo(4), photo(5)]),
    ])
    expect(messages[0]?.parts.filter((p) => 'inlineData' in p)).toHaveLength(3)
  })
})
