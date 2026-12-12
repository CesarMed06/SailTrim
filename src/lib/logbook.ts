import type { BeaufortForce, BoatType, DouglasScale, ExperienceLevel, WindAngle } from '../types'
import { formatTrimPlan, splitTrimPlan, type StructuredTrimPlan } from './trim-plan'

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

export interface LogbookLabels {
  title: string
  exported: (date: string) => string
  boat: string
  angle: string
  wind: string
  sea: string
  level: string
  mode: string
  summary: string
  notes: string
  boatType: (boatType: BoatType) => string
  experience: (experience: ExperienceLevel) => string
  windAngle: (windAngle: WindAngle) => string
  modeLabel: (mode: LogMode) => string
  seaState: (seaState: DouglasScale) => string
  planGroups: Record<'mainsail' | 'headsail' | 'rigging' | 'crew' | 'safety', string>
}

export interface LogbookExportEntry {
  id: string
  createdAt: string
  boatType: BoatType
  windAngle: WindAngle
  windForce: BeaufortForce
  seaState: DouglasScale | null
  experience: ExperienceLevel
  mode: LogMode
  summary: string
  note: string
  plan: string
  settings: StructuredTrimPlan | null
}

export interface LogbookExport {
  app: 'SailTrim'
  version: 1
  exportedAt: string
  entries: LogbookExportEntry[]
}

const PLAN_GROUPS = ['mainsail', 'headsail', 'rigging', 'crew'] as const

function demoteHeadings(markdown: string): string {
  return markdown.replace(/^(#{1,5})\s/gm, '#$1 ')
}

function settingsToMarkdown(plan: StructuredTrimPlan, labels: LogbookLabels): string {
  const blocks: string[] = []
  if (plan.summary) blocks.push(plan.summary)
  for (const key of PLAN_GROUPS) {
    const items = plan[key]
    if (items.length === 0) continue
    const lines = [`## ${labels.planGroups[key]}`, '']
    for (const item of items) {
      lines.push(`- **${item.item}** — ${item.setting}${item.reason ? ` (${item.reason})` : ''}`)
    }
    blocks.push(lines.join('\n'))
  }
  if (plan.safety.length > 0) {
    const lines = [`## ${labels.planGroups.safety}`, '']
    for (const note of plan.safety) lines.push(`- ${note}`)
    blocks.push(lines.join('\n'))
  }
  return blocks.join('\n\n')
}

export function logbookToMarkdown(
  entries: LogEntry[],
  locale: string,
  labels: LogbookLabels,
  exportedAt = Date.now(),
): string {
  if (entries.length === 0) return ''
  const exportDate = new Date(exportedAt).toLocaleString(locale, { dateStyle: 'long', timeStyle: 'short' })
  const blocks: string[] = [`# ${labels.title}\n\n_${labels.exported(exportDate)}_`]
  for (const entry of entries) {
    const date = new Date(entry.createdAt).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })
    const lines: string[] = [`## ${date}`, '']
    lines.push(`- **${labels.boat}:** ${labels.boatType(entry.boatType)}`)
    lines.push(`- **${labels.angle}:** ${entry.windAngle}° ${labels.windAngle(entry.windAngle)}`)
    lines.push(`- **${labels.wind}:** F${entry.windForce}`)
    if (entry.seaState !== undefined) lines.push(`- **${labels.sea}:** ${labels.seaState(entry.seaState)}`)
    lines.push(`- **${labels.level}:** ${labels.experience(entry.experience)}`)
    lines.push(`- **${labels.mode}:** ${labels.modeLabel(entry.mode)}`)
    const summary = entry.summary.trim()
    if (summary) lines.push('', `**${labels.summary}:** ${summary}`)
    const note = entry.note.trim()
    if (note) lines.push('', `**${labels.notes}:** ${note}`)
    const { markdown, plan } = splitTrimPlan(entry.plan)
    const body = markdown || (plan ? settingsToMarkdown(plan, labels) : '')
    if (body) lines.push('', demoteHeadings(body))
    blocks.push(lines.join('\n'))
  }
  return `${blocks.join('\n\n---\n\n')}\n`
}

export function logbookToJson(entries: LogEntry[], exportedAt = Date.now()): string {
  const payload: LogbookExport = {
    app: 'SailTrim',
    version: 1,
    exportedAt: new Date(exportedAt).toISOString(),
    entries: entries.map((entry) => {
      const { markdown, plan } = splitTrimPlan(entry.plan)
      return {
        id: entry.id,
        createdAt: new Date(entry.createdAt).toISOString(),
        boatType: entry.boatType,
        windAngle: entry.windAngle,
        windForce: entry.windForce,
        seaState: entry.seaState ?? null,
        experience: entry.experience,
        mode: entry.mode,
        summary: entry.summary,
        note: entry.note,
        plan: markdown,
        settings: plan,
      }
    }),
  }
  return `${JSON.stringify(payload, null, 2)}\n`
}
