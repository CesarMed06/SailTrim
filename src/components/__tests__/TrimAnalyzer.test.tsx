import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { TrimProvider } from '../../context/TrimContext'
import { LogbookProvider } from '../../context/LogbookContext'
import i18n from '../../i18n'
import TrimAnalyzer from '../TrimAnalyzer'

const keyState = vi.hoisted(() => ({ value: null as string | null }))
const analyzeStream = vi.hoisted(() => ({ fn: vi.fn() }))

vi.mock('../../lib/gemini', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/gemini')>()
  return {
    ...actual,
    getApiKey: () => keyState.value,
    analyzeTrimStream: analyzeStream.fn,
  }
})

function renderAnalyzer() {
  const onOpenApiKey = vi.fn()
  const view = render(
    <LogbookProvider>
      <TrimProvider>
        <TrimAnalyzer onOpenApiKey={onOpenApiKey} />
      </TrimProvider>
    </LogbookProvider>,
  )
  return { onOpenApiKey, view }
}

beforeEach(async () => {
  await i18n.changeLanguage('es')
  localStorage.clear()
  keyState.value = null
  analyzeStream.fn.mockReset()
  analyzeStream.fn.mockImplementation(() => new Promise<string>(() => {}))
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

  it('shows the key settings table when the reply carries a structured plan', async () => {
    keyState.value = 'user-key'
    analyzeStream.fn.mockResolvedValue(
      '## Resumen\n\nViento estable.\n\n<!--TRIM_PLAN_JSON-->\n{"summary":"Estable","mainsail":[{"item":"Cunningham","setting":"Flojo","reason":"Poca bolsa"}],"headsail":[],"rigging":[],"crew":[],"safety":["Chaleco puesto"]}',
    )
    renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))

    expect(await screen.findByText('Ajustes clave')).toBeInTheDocument()
    expect(screen.getByText('Cunningham')).toBeInTheDocument()
    expect(screen.getByText('Chaleco puesto')).toBeInTheDocument()
  })

  it('clears the sample plan when a real analysis starts with a key', () => {
    const { view } = renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))
    expect(screen.getByText('Plan de ejemplo')).toBeInTheDocument()

    keyState.value = 'user-key'
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))

    expect(analyzeStream.fn).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Plan de ejemplo')).not.toBeInTheDocument()
    expect(view.container.textContent).not.toContain('Cazar el pajarín')
  })

  it('clears the previous plan while a new analysis runs', async () => {
    keyState.value = 'user-key'
    analyzeStream.fn.mockResolvedValueOnce('## Resumen\n\nPrimer plan.\n')
    const { view } = renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))
    await waitFor(() => expect(view.container.textContent).toContain('Primer plan'))

    analyzeStream.fn.mockImplementationOnce(() => new Promise<string>(() => {}))
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))

    expect(view.container.textContent).not.toContain('Primer plan')
    expect(screen.getByText('Consultando al patrón…')).toBeInTheDocument()
  })

  it('drops the plan when the interface language changes', async () => {
    keyState.value = 'user-key'
    analyzeStream.fn.mockResolvedValue('## Resumen\n\nViento estable.\n')
    const { view } = renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))
    await waitFor(() => expect(view.container.textContent).toContain('Viento estable'))

    await act(async () => {
      await i18n.changeLanguage('en')
    })

    expect(view.container.textContent).not.toContain('Viento estable')
    expect(screen.getByRole('button', { name: /Analyze trim/i })).toBeInTheDocument()
  })

  it('explains on screen that the language change cleared the plan', async () => {
    keyState.value = 'user-key'
    analyzeStream.fn.mockResolvedValue('## Resumen\n\nViento estable.\n')
    const { view } = renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))
    await waitFor(() => expect(view.container.textContent).toContain('Viento estable'))

    await act(async () => {
      await i18n.changeLanguage('en')
    })

    expect(screen.getByText('Previous plan cleared')).toBeInTheDocument()
    expect(screen.getByText(/Press «Analyze trim» to see it in the new language/i)).toBeInTheDocument()
  })

  it('hides the notice when a new analysis starts', async () => {
    keyState.value = 'user-key'
    analyzeStream.fn.mockResolvedValue('## Resumen\n\nViento estable.\n')
    const { view } = renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))
    await waitFor(() => expect(view.container.textContent).toContain('Viento estable'))

    await act(async () => {
      await i18n.changeLanguage('en')
    })
    expect(screen.getByText('Previous plan cleared')).toBeInTheDocument()

    analyzeStream.fn.mockImplementation(() => new Promise<string>(() => {}))
    fireEvent.click(screen.getByRole('button', { name: /Analyze trim/i }))

    expect(screen.queryByText('Previous plan cleared')).not.toBeInTheDocument()
  })

  it('shows no notice when the language changes with no plan on screen', async () => {
    renderAnalyzer()
    await act(async () => {
      await i18n.changeLanguage('en')
    })
    expect(screen.queryByText('Previous plan cleared')).not.toBeInTheDocument()
  })

  it('aborts the running request when the language changes', async () => {
    keyState.value = 'user-key'
    const signals: AbortSignal[] = []
    analyzeStream.fn.mockImplementation((_c, _k, _onText, signal: AbortSignal) => {
      signals.push(signal)
      return new Promise<string>(() => {})
    })
    renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))
    expect(signals[0]?.aborted).toBe(false)

    await act(async () => {
      await i18n.changeLanguage('en')
    })

    expect(signals[0]?.aborted).toBe(true)
  })

  it('starts a new analysis after the language change drops the running one', async () => {
    keyState.value = 'user-key'
    const { view } = renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))
    expect(screen.getByText('Consultando al patrón…')).toBeInTheDocument()

    await act(async () => {
      await i18n.changeLanguage('en')
    })
    fireEvent.click(screen.getByRole('button', { name: /Analyze trim/i }))

    expect(analyzeStream.fn).toHaveBeenCalledTimes(2)
    expect(view.container.textContent).toContain('Consulting the skipper')
  })

  it('drops a reply that arrives after the language change', async () => {
    keyState.value = 'user-key'
    let finish: (text: string) => void = () => {}
    analyzeStream.fn.mockImplementation(() => new Promise<string>((resolve) => {
      finish = resolve
    }))
    const { view } = renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))

    await act(async () => {
      await i18n.changeLanguage('en')
    })
    await act(async () => {
      finish('## Summary\n\nLate reply.\n')
    })

    expect(view.container.textContent).not.toContain('Late reply')
    expect(screen.getByText('Previous plan cleared')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Analyze trim/i })).toBeInTheDocument()
  })

  it('explains that the running analysis stopped when the language changes', async () => {
    keyState.value = 'user-key'
    renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))
    expect(screen.getByText('Consultando al patrón…')).toBeInTheDocument()

    await act(async () => {
      await i18n.changeLanguage('en')
    })

    expect(screen.queryByText('Consulting the skipper…')).not.toBeInTheDocument()
    expect(screen.getByText('Previous plan cleared')).toBeInTheDocument()
    expect(screen.getByText(/Press «Analyze trim» to see it in the new language/i)).toBeInTheDocument()
  })

  it('saves the finished plan to the logbook', async () => {
    keyState.value = 'user-key'
    analyzeStream.fn.mockResolvedValue(
      '## Resumen\n\nViento estable.\n\n<!--TRIM_PLAN_JSON-->\n{"summary":"Estable y plano","mainsail":[],"headsail":[],"rigging":[],"crew":[],"safety":[]}',
    )
    renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))
    fireEvent.click(await screen.findByRole('button', { name: 'Guardar en bitácora' }))

    expect(screen.getByText('✓ Guardado')).toBeInTheDocument()
    const stored = JSON.parse(localStorage.getItem('sailtrim-logbook') ?? '[]')
    expect(stored).toHaveLength(1)
    expect(stored[0].summary).toBe('Estable y plano')
    expect(stored[0].windAngle).toBe(45)
  })

  it('does not offer to save the sample plan', () => {
    renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))
    expect(screen.queryByRole('button', { name: 'Guardar en bitácora' })).not.toBeInTheDocument()
  })
})
