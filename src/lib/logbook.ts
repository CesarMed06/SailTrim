import type { BeaufortForce, BoatType, DouglasScale, ExperienceLevel, WindAngle } from '../types'
import { formatTrimPlan } from './trim-plan'

export type LogMode = 'manual' | 'demo' | 'live'

export interface LogEntry {
  id: string
  createdAt: number
  boatType: BoatType
  windForce: BeaufortForce
  windAngle: WindAngle
  seaState?: DouglasScale
  experience: ExperienceLevel
  mode: LogMode
  summary: string
  plan: string
  note: string
}

export type LogDraft = Omit<LogEntry, 'id' | 'createdAt' | 'note'>

export interface LogConditions {
  boatType: BoatType
  windForce: BeaufortForce
  windAngle: WindAngle
  seaState?: DouglasScale
  experience: ExperienceLevel
  mode: LogMode
}

export const MAX_LOG_ENTRIES = 20

const BOAT_TYPES: BoatType[] = ['monohull', 'catamaran', 'trimaran', 'cruiser', 'racer', 'dinghy']
const LEVELS: ExperienceLevel[] = ['beginner', 'intermediate', 'advanced']
const MODES: LogMode[] = ['manual', 'demo', 'live']
const ANGLES: WindAngle[] = [0, 15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165, 180]

export function summarize(markdown: string, summary = ''): string {
  const clean = summary.replace(/\s+/g, ' ').trim()
  if (clean) return clean.length > 240 ? `${clean.slice(0, 237)}…` : clean
  const first = markdown
    .split('\n')
    .map((line) => line.replace(/^[#>\s*_`-]+/, '').replace(/[*_`]/g, '').trim())
    .find((line) => line.length > 0)
  if (!first) return ''
  return first.length > 160 ? `${first.slice(0, 157)}…` : first
}

export function sanitizeConditions(value: unknown): LogConditions | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  const boatType = BOAT_TYPES.includes(record.boatType as BoatType) ? (record.boatType as BoatType) : null
  const experience = LEVELS.includes(record.experience as ExperienceLevel) ? (record.experience as ExperienceLevel) : null
  const mode = MODES.includes(record.mode as LogMode) ? (record.mode as LogMode) : null
  const windAngle = ANGLES.includes(record.windAngle as WindAngle) ? (record.windAngle as WindAngle) : null
  const force = record.windForce
  if (!boatType || !experience || !mode || windAngle === null) return null
  if (typeof force !== 'number' || !Number.isInteger(force) || force < 0 || force > 12) return null
  const sea = record.seaState
  const seaState =
    typeof sea === 'number' && Number.isInteger(sea) && sea >= 0 && sea <= 9 ? (sea as DouglasScale) : undefined
  return {
    boatType,
    windForce: force as BeaufortForce,
    windAngle,
    seaState,
    experience,
    mode,
  }
}

export function sanitizeEntry(value: unknown): LogEntry | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  const id = typeof record.id === 'string' ? record.id : ''
  const createdAt = typeof record.createdAt === 'number' && Number.isFinite(record.createdAt) ? record.createdAt : 0
  const plan = typeof record.plan === 'string' ? record.plan : ''
  if (!id || !createdAt || !plan.trim()) return null
  const conditions = sanitizeConditions(record)
  if (!conditions) return null
  return {
    id,
    createdAt,
    ...conditions,
    summary: typeof record.summary === 'string' ? record.summary : '',
    plan,
    note: typeof record.note === 'string' ? record.note : '',
  }
}

export function parseLogbook(raw: string | null): LogEntry[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const entries: LogEntry[] = []
    for (const item of parsed) {
      const entry = sanitizeEntry(item)
      if (entry) entries.push(entry)
    }
    return trimEntries(entries)
  } catch {
    return []
  }
}

export function trimEntries(entries: LogEntry[]): LogEntry[] {
  if (entries.length <= MAX_LOG_ENTRIES) return entries
  return [...entries].sort((a, b) => b.createdAt - a.createdAt).slice(0, MAX_LOG_ENTRIES)
}

export function logbookToText(entries: LogEntry[], locale: string): string {
  if (entries.length === 0) return ''
  const blocks: string[] = []
  for (const entry of entries) {
    const date = new Date(entry.createdAt).toLocaleString(locale)
    blocks.push(`=== ${date} ===`)
    blocks.push(
      `${entry.boatType} · ${entry.windAngle}° · F${entry.windForce} · ${entry.experience} · ${entry.mode}`,
    )
    if (entry.summary) blocks.push(entry.summary)
    if (entry.note.trim()) blocks.push('', entry.note.trim())
    blocks.push('', formatTrimPlan(entry.plan), '')
  }
  return blocks.join('\n')
}
