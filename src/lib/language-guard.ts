const ES_MARKERS = new Set([
  'el', 'la', 'los', 'las', 'del', 'que', 'con', 'para', 'por', 'una', 'pero', 'cuando', 'desde',
  'hacia', 'sobre', 'todo', 'tambien', 'barco', 'viento', 'vela', 'velas', 'escota', 'rizos',
  'mayor', 'foque', 'mastil', 'jarcia', 'tripulacion', 'seguridad', 'resumen', 'cazar', 'filar',
  'adrizar', 'botavara', 'carro', 'tension', 'proa', 'popa',
])

const EN_MARKERS = new Set([
  'the', 'and', 'with', 'for', 'that', 'this', 'you', 'not', 'from', 'your', 'when', 'keep',
  'ease', 'boat', 'wind', 'sail', 'sails', 'sheet', 'reef', 'mainsail', 'headsail', 'crew',
  'safety', 'summary', 'trim', 'helm', 'shrouds', 'backstay', 'boom', 'leech', 'luff', 'bow', 'stern',
])

const MIN_WORDS = 30
const MIN_MARKERS = 8
const MIN_RATIO = 1.4

function countMarkers(words: string[], markers: Set<string>): number {
  let total = 0
  for (const word of words) {
    if (markers.has(word)) total += 1
  }
  return total
}

export function detectReplyLanguage(text: string): 'es' | 'en' | 'unknown' {
  const words = text.toLowerCase().match(/[a-záéíóúñü]{2,}/g) ?? []
  if (words.length < MIN_WORDS) return 'unknown'
  const es = countMarkers(words, ES_MARKERS)
  const en = countMarkers(words, EN_MARKERS)
  const strong = Math.max(es, en)
  const weak = Math.min(es, en)
  if (strong < MIN_MARKERS || strong < weak * MIN_RATIO) return 'unknown'
  return es > en ? 'es' : 'en'
}

export function replyLanguageMismatch(text: string, expected: 'es' | 'en'): boolean {
  const found = detectReplyLanguage(text)
  return found !== 'unknown' && found !== expected
}
