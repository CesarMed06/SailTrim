import { describe, expect, it } from 'vitest'
import { detectReplyLanguage, replyLanguageMismatch } from '../language-guard'

const SPANISH =
  '## Resumen\n\nEl barco navega con el viento de la amura a fuerza nueve y la mar está enorme. ' +
  'La prioridad es reducir la vela mayor para que la tripulación pueda trabajar con seguridad, ' +
  'y para que el foque no flamee cuando el viento entra por la proa. Cazar la escota del foque ' +
  'y revisar la jarcia antes de cada racha.'

const ENGLISH =
  '## Summary\n\nThe boat sails with the wind off the bow at force nine and the sea is huge. ' +
  'The priority is to reduce the mainsail so the crew can work with safety, and so the jib does ' +
  'not flail when the wind comes over the bow. Trim the jib sheet and check the rigging before each puff.'

describe('detectReplyLanguage', () => {
  it('detects a Spanish reply', () => {
    expect(detectReplyLanguage(SPANISH)).toBe('es')
  })

  it('detects an English reply', () => {
    expect(detectReplyLanguage(ENGLISH)).toBe('en')
  })

  it('stays undecided on short answers', () => {
    expect(detectReplyLanguage('## Resumen Caza el pajarín.')).toBe('unknown')
  })
})

describe('replyLanguageMismatch', () => {
  it('flags a Spanish reply when English was asked', () => {
    expect(replyLanguageMismatch(SPANISH, 'en')).toBe(true)
  })

  it('accepts an English reply when English was asked', () => {
    expect(replyLanguageMismatch(ENGLISH, 'en')).toBe(false)
  })

  it('accepts a Spanish reply when Spanish was asked', () => {
    expect(replyLanguageMismatch(SPANISH, 'es')).toBe(false)
  })

  it('ignores answers it cannot judge', () => {
    expect(replyLanguageMismatch('ok', 'en')).toBe(false)
  })
})
