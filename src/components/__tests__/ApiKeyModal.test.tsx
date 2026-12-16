import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import { resetStorageFailure } from '../../lib/storage'
import ApiKeyModal from '../ApiKeyModal'

beforeEach(async () => {
  await i18n.changeLanguage('es')
  localStorage.clear()
  resetStorageFailure()
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  resetStorageFailure()
})

describe('ApiKeyModal', () => {
  it('saves the key and confirms', () => {
    vi.useFakeTimers()
    const onClose = vi.fn()
    render(<ApiKeyModal open onClose={onClose} onOpenGuide={() => {}} />)
    fireEvent.change(screen.getByLabelText('API key de Gemini'), { target: { value: 'AIza-test' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(localStorage.getItem('sailtrim-gemini-key')).toBe('AIza-test')
    expect(screen.getByRole('button', { name: /Guardada/ })).toBeInTheDocument()
    act(() => {
      vi.advanceTimersByTime(900)
    })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('keeps the key unsaved and warns when storage is blocked', () => {
    const onClose = vi.fn()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })
    render(<ApiKeyModal open onClose={onClose} onOpenGuide={() => {}} />)
    fireEvent.change(screen.getByLabelText('API key de Gemini'), { target: { value: 'AIza-test' } })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.getByText(/No se pudo guardar/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Guardada/ })).not.toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })
})
