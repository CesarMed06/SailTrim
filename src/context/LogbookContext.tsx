import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { parseLogbook, trimEntries, type LogDraft, type LogEntry } from '../lib/logbook'
import { LogbookContext } from './logbook-context'
import { safeGetItem, safeSetItem } from '../lib/storage'

const STORAGE_KEY = 'sailtrim-logbook'

let uidCounter = Date.now()

function generateId(): string {
  return `log-${(++uidCounter).toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

function loadEntries(): LogEntry[] {
  try {
    return parseLogbook(safeGetItem(STORAGE_KEY))
  } catch {
    return []
  }
}

export function LogbookProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<LogEntry[]>(loadEntries)

  useEffect(() => {
    safeSetItem(STORAGE_KEY, JSON.stringify(entries))
  }, [entries])

  const addEntry = useCallback((draft: LogDraft) => {
    const entry: LogEntry = {
      ...draft,
      id: generateId(),
      createdAt: Date.now(),
      note: '',
    }
    setEntries((prev) => trimEntries([entry, ...prev]))
  }, [])

  const setNote = useCallback((id: string, note: string) => {
    setEntries((prev) => prev.map((entry) => (entry.id === id ? { ...entry, note } : entry)))
  }, [])

  const removeEntry = useCallback((id: string) => {
    setEntries((prev) => prev.filter((entry) => entry.id !== id))
  }, [])

  const clearAll = useCallback(() => setEntries([]), [])

  return (
    <LogbookContext.Provider value={{ entries, addEntry, setNote, removeEntry, clearAll }}>
      {children}
    </LogbookContext.Provider>
  )
}
