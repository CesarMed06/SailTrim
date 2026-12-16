import { useEffect, useSyncExternalStore } from 'react'
import { isStorageFailed, probeStorage, subscribeStorageFailure } from '../lib/storage'

export function useStorageFailure(): boolean {
  const failed = useSyncExternalStore(subscribeStorageFailure, isStorageFailed, isStorageFailed)

  useEffect(() => {
    probeStorage()
  }, [])

  return failed
}
