import { sanitizeSnapshot, type PlanSnapshot } from './plan-share'

export const LAST_PLAN_KEY = 'sailtrim-last-plan'

export interface StoredPlan extends PlanSnapshot {
  savedAt: number
}

export function parseStoredPlan(raw: string | null): StoredPlan | null {
  if (!raw) return null
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return null
  }
  const snapshot = sanitizeSnapshot(value)
  if (!snapshot || !value || typeof value !== 'object') return null
  const savedAt = (value as { savedAt?: unknown }).savedAt
  if (typeof savedAt !== 'number' || !Number.isFinite(savedAt) || savedAt <= 0) return null
  return { ...snapshot, savedAt }
}

export function readLastPlan(): StoredPlan | null {
  try {
    return parseStoredPlan(localStorage.getItem(LAST_PLAN_KEY))
  } catch {
    return null
  }
}

export function writeLastPlan(snapshot: PlanSnapshot): void {
  try {
    localStorage.setItem(LAST_PLAN_KEY, JSON.stringify({ ...snapshot, savedAt: Date.now() }))
  } catch {
  }
}
