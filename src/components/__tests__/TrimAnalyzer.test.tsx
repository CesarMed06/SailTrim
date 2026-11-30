import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { TrimProvider } from '../../context/TrimContext'
import TrimAnalyzer from '../TrimAnalyzer'

function renderAnalyzer() {
  const onOpenApiKey = vi.fn()
  const view = render(
    <TrimProvider>
      <TrimAnalyzer onOpenApiKey={onOpenApiKey} />
    </TrimProvider>,
  )
  return { onOpenApiKey, view }
}

beforeEach(() => {
  localStorage.clear()
})

describe('TrimAnalyzer', () => {
  it('shows the sample plan instead of the key dialog when there is no key', () => {
    const { onOpenApiKey } = renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))
    expect(screen.getByText('Plan de ejemplo')).toBeInTheDocument()
    expect(screen.getByText(/no está calculado con tu viento/i)).toBeInTheDocument()
    expect(onOpenApiKey).not.toHaveBeenCalled()
  })

  it('renders every section of the sample plan', () => {
    const { view } = renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))
    const text = view.container.textContent ?? ''
    for (const heading of ['Resumen', 'Vela mayor', 'Foque / Genoa', 'Mástil y jarcia', 'Tripulación', 'Seguridad']) {
      expect(text).toContain(heading)
    }
    expect(text.toLowerCase()).toContain('cunningham')
    expect(text.toLowerCase()).toContain('backstay')
  })

  it('opens the key dialog from the sample notice', () => {
    const { onOpenApiKey } = renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Añadir mi clave' }))
    expect(onOpenApiKey).toHaveBeenCalledTimes(1)
  })
})
