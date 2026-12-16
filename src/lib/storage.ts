type StorageListener = () => void

let failed = false
const listeners = new Set<StorageListener>()

export function markStorageFailure(): void {
  if (failed) return
  failed = true
  listeners.forEach((listener) => listener())
}

export function isStorageFailed(): boolean {
  return failed
}

export function subscribeStorageFailure(listener: StorageListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function resetStorageFailure(): void {
  failed = false
}

export function safeGetItem(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    markStorageFailure()
    return null
  }
}

export function safeSetItem(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    markStorageFailure()
    return false
  }
}

export function safeRemoveItem(key: string): boolean {
  try {
    localStorage.removeItem(key)
    return true
  } catch {
    markStorageFailure()
    return false
  }
}

export function probeStorage(): boolean {
  const key = 'sailtrim-storage-probe'
  try {
    localStorage.setItem(key, '1')
    localStorage.removeItem(key)
    return true
  } catch {
    markStorageFailure()
    return false
  }
}
