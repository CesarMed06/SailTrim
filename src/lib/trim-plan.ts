export interface TrimPlanItem {
  item: string
  setting: string
  reason?: string
}

export interface StructuredTrimPlan {
  summary: string
  mainsail: TrimPlanItem[]
  headsail: TrimPlanItem[]
  rigging: TrimPlanItem[]
  crew: TrimPlanItem[]
  safety: string[]
}

export const TRIM_PLAN_MARKER = '<!--TRIM_PLAN_JSON-->'

const COMMENT_OPEN = '<!--'

function markerStart(raw: string): number {
  const start = raw.lastIndexOf(COMMENT_OPEN)
  if (start === -1) return -1
  const rest = raw.slice(start)
  return rest.startsWith(TRIM_PLAN_MARKER) || TRIM_PLAN_MARKER.startsWith(rest) ? start : -1
}

function toItems(value: unknown): TrimPlanItem[] {
  if (!Array.isArray(value)) return []
  const items: TrimPlanItem[] = []
  for (const entry of value) {
    if (!entry || typeof entry !== 'object') continue
    const record = entry as Record<string, unknown>
    const item = typeof record.item === 'string' ? record.item.trim() : ''
    const setting = typeof record.setting === 'string' ? record.setting.trim() : ''
    if (!item || !setting) continue
    const reason = typeof record.reason === 'string' ? record.reason.trim() : ''
    items.push(reason ? { item, setting, reason } : { item, setting })
  }
  return items
}

function toStrings(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim())
    .filter(Boolean)
}

export function parseTrimPlan(raw: string): StructuredTrimPlan | null {
  const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim()
  if (!cleaned) return null
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start === -1 || end <= start) return null
  let value: unknown
  try {
    value = JSON.parse(cleaned.slice(start, end + 1))
  } catch {
    return null
  }
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  const plan: StructuredTrimPlan = {
    summary: typeof record.summary === 'string' ? record.summary.trim() : '',
    mainsail: toItems(record.mainsail),
    headsail: toItems(record.headsail),
    rigging: toItems(record.rigging),
    crew: toItems(record.crew),
    safety: toStrings(record.safety),
  }
  const empty =
    !plan.summary &&
    plan.mainsail.length === 0 &&
    plan.headsail.length === 0 &&
    plan.rigging.length === 0 &&
    plan.crew.length === 0 &&
    plan.safety.length === 0
  return empty ? null : plan
}

export function formatTrimPlan(raw: string): string {
  const { markdown, plan } = splitTrimPlan(raw)
  if (!plan) return markdown
  const json = `\`\`\`json\n${JSON.stringify(plan, null, 2)}\n\`\`\``
  return markdown ? `${markdown}\n\n${json}` : json
}

export function splitTrimPlan(raw: string): { markdown: string; plan: StructuredTrimPlan | null } {
  const start = markerStart(raw)
  if (start === -1) return { markdown: raw.trim(), plan: null }
  const markdown = raw.slice(0, start).trim()
  const rest = raw.slice(start)
  if (!rest.startsWith(TRIM_PLAN_MARKER)) return { markdown, plan: null }
  return { markdown, plan: parseTrimPlan(rest.slice(TRIM_PLAN_MARKER.length)) }
}
