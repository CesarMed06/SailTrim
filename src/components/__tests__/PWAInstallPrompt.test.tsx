import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import PWAInstallPrompt from '../PWAInstallPrompt'

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
const DESKTOP_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0 Safari/537.36'

function stubEnv({ userAgent, standalone }: { userAgent: string; standalone: boolean }) {
  Object.defineProperty(window.navigator, 'userAgent', { value: userAgent, configurable: true })
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: standalone,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia
}

function waitForPrompt() {
  act(() => {
    vi.advanceTimersByTime(30000)
  })
}

beforeEach(() => {
  localStorage.clear()
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('PWAInstallPrompt', () => {
  it('tells iPhone users how to install, since there is no install button', () => {
    stubEnv({ userAgent: IPHONE_UA, standalone: false })
    render(<PWAInstallPrompt />)
    waitForPrompt()

    expect(screen.getByText('Añade SailTrim a tu pantalla de inicio')).toBeInTheDocument()
    expect(screen.getByText(/no hay botón de instalar/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Ver los pasos' }))
    expect(screen.getByText('Instalar SailTrim en iOS')).toBeInTheDocument()
    expect(screen.getByText(/Añadir a pantalla de inicio/i)).toBeInTheDocument()
  })

  it('traps focus in the steps dialog and closes it with Escape', () => {
    stubEnv({ userAgent: IPHONE_UA, standalone: false })
    render(<PWAInstallPrompt />)
    waitForPrompt()

    fireEvent.click(screen.getByRole('button', { name: 'Ver los pasos' }))
    const dialog = screen.getByRole('dialog', { name: 'Instalar SailTrim en iOS' })
    expect(dialog.contains(document.activeElement)).toBe(true)

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('stays hidden on desktop until the browser offers an install', () => {
    stubEnv({ userAgent: DESKTOP_UA, standalone: false })
    render(<PWAInstallPrompt />)
    waitForPrompt()
    expect(screen.queryByText(/Instalar SailTrim en tu dispositivo/i)).not.toBeInTheDocument()
  })

  it('stays hidden when the app already runs installed', () => {
    stubEnv({ userAgent: IPHONE_UA, standalone: true })
    render(<PWAInstallPrompt />)
    waitForPrompt()
    expect(screen.queryByText(/pantalla de inicio/i)).not.toBeInTheDocument()
  })
})
