import { createContext, useContext } from 'react'
import type { LogDraft, LogEntry } from '../lib/logbook'

export interface LogbookValue {
  entries: LogEntry[]
  addEntry: (draft: LogDraft) => void
  setNote: (id: string, note: string) => void
  removeEntry: (id: string) => void
  clearAll: () => void
}

export const LogbookContext = createContext<LogbookValue | null>(null)

export function useLogbook() {
  const ctx = useContext(LogbookContext)
  if (!ctx) throw new Error('useLogbook debe usarse dentro de LogbookProvider')
  return ctx
}
