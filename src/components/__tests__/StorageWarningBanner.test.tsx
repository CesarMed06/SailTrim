import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import { resetStorageFailure, safeSetItem } from '../../lib/storage'
import StorageWarningBanner from '../StorageWarningBanner'

beforeEach(async () => {
  await i18n.changeLanguage('es')
  localStorage.clear()
  resetStorageFailure()
})

afterEach(() => {
  vi.restoreAllMocks()
  resetStorageFailure()
})

describe('StorageWarningBanner', () => {
  it('stays hidden while the browser saves data', () => {
    render(<StorageWarningBanner />)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('appears when a write fails', () => {
    render(<StorageWarningBanner />)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    act(() => {
      safeSetItem('k', 'v')
    })
    expect(screen.getByRole('alert')).toHaveTextContent(/no está guardando tus datos/i)
  })

  it('appears on mount when the browser blocks storage', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    render(<StorageWarningBanner />)
    expect(await screen.findByRole('alert')).toHaveTextContent(/no está guardando tus datos/i)
  })
})
