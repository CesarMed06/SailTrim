import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { TrimProvider } from '../../context/TrimContext'
import { LogbookProvider } from '../../context/LogbookContext'
import i18n from '../../i18n'
import TrimAnalyzer from '../TrimAnalyzer'
import { decodeSharedPlan, encodeSharedPlan, type PlanSnapshot } from '../../lib/plan-share'
import { LAST_PLAN_KEY } from '../../lib/last-plan'

const sharedConditions = {
  boatType: 'catamaran' as const,
  windForce: 6 as const,
  windAngle: 120 as const,
  seaState: 3 as const,
  experience: 'advanced' as const,
  mode: 'manual' as const,
}

function sharedPlan(overrides: Partial<PlanSnapshot> = {}): PlanSnapshot {
  return {
    lang: 'es',
    result: '## Resumen\n\nPlan compartido desde el barco.\n',
    conditions: sharedConditions,
    ...overrides,
  }
}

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
  window.history.replaceState(null, '', '/')
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true, writable: true })
  Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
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

  it('shows a plan received by link and clears the hash', async () => {
    const token = await encodeSharedPlan(sharedPlan())
    window.history.replaceState(null, '', `/#plan=${token}`)
    const { view } = renderAnalyzer()

    expect(await screen.findByText('Plan compartido')).toBeInTheDocument()
    expect(view.container.textContent).toContain('Plan compartido desde el barco')
    expect(window.location.hash).toBe('')
    expect(screen.getByText('Catamarán · 120° Largo · F6 · Marejada · Avanzado')).toBeInTheDocument()
    expect(screen.getByText('Plan recibido por enlace')).toBeInTheDocument()
  })

  it('scrolls to the shared plan so it is visible on arrival', async () => {
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    const token = await encodeSharedPlan(sharedPlan())
    window.history.replaceState(null, '', `/#plan=${token}`)
    renderAnalyzer()

    expect(await screen.findByText('Plan compartido')).toBeInTheDocument()
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled())
    const target = scrollIntoView.mock.contexts[0] as HTMLElement
    expect(target.textContent).toContain('Plan compartido desde el barco')
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
  })

  it('warns when the shared link is broken', async () => {
    const scrollIntoView = vi.fn()
    Element.prototype.scrollIntoView = scrollIntoView
    window.history.replaceState(null, '', '/#plan=zbroken')
    renderAnalyzer()

    expect(await screen.findByText('Enlace no válido')).toBeInTheDocument()
    expect(screen.getByText(/incompleto o dañado/)).toBeInTheDocument()
    expect(screen.queryByText('Plan compartido')).not.toBeInTheDocument()
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalled())
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView
  })

  it('saves a shared plan with the conditions from the link', async () => {
    const token = await encodeSharedPlan(sharedPlan())
    window.history.replaceState(null, '', `/#plan=${token}`)
    renderAnalyzer()
    fireEvent.click(await screen.findByRole('button', { name: 'Guardar en bitácora' }))

    const stored = JSON.parse(localStorage.getItem('sailtrim-logbook') ?? '[]')
    expect(stored).toHaveLength(1)
    expect(stored[0].boatType).toBe('catamaran')
    expect(stored[0].windAngle).toBe(120)
    expect(stored[0].windForce).toBe(6)
    expect(stored[0].seaState).toBe(3)
    expect(stored[0].experience).toBe('advanced')
    expect(stored[0].mode).toBe('manual')
  })

  it('opens a shared plan in its own language', async () => {
    const token = await encodeSharedPlan(
      sharedPlan({ lang: 'en', result: '## Summary\n\nThe skipper shared this plan.\n' }),
    )
    window.history.replaceState(null, '', `/#plan=${token}`)
    renderAnalyzer()

    expect(await screen.findByText('Shared plan')).toBeInTheDocument()
    expect(i18n.language).toBe('en')
    expect(screen.getByText('Plan received by link')).toBeInTheDocument()
    expect(screen.queryByText('Previous plan cleared')).not.toBeInTheDocument()
  })

  it('does not replace the last local plan with a shared one', async () => {
    const token = await encodeSharedPlan(sharedPlan())
    window.history.replaceState(null, '', `/#plan=${token}`)
    renderAnalyzer()
    expect(await screen.findByText('Plan compartido')).toBeInTheDocument()
    expect(localStorage.getItem(LAST_PLAN_KEY)).toBeNull()
  })

  it('restores the last saved plan when the app opens offline', async () => {
    const last = sharedPlan({
      result: '## Resumen\n\nÚltimo plan a bordo.\n',
      conditions: { ...sharedConditions, boatType: 'monohull', windForce: 4, windAngle: 45, seaState: undefined },
    })
    localStorage.setItem(
      LAST_PLAN_KEY,
      JSON.stringify({ ...last, savedAt: new Date('2026-05-02T10:30:00').getTime() }),
    )
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true, writable: true })
    const { view } = renderAnalyzer()

    expect(await screen.findByText('Último plan guardado')).toBeInTheDocument()
    expect(view.container.textContent).toContain('Último plan a bordo')
    expect(screen.getByText(/Sin conexión: este es el último plan que recibiste/)).toBeInTheDocument()
    expect(screen.getByText('Último plan guardado en este dispositivo')).toBeInTheDocument()
    expect(screen.queryByText(/Pulsa «Analizar trimado»/)).not.toBeInTheDocument()
  })

  it('does not restore the last plan when the app opens online', async () => {
    localStorage.setItem(LAST_PLAN_KEY, JSON.stringify({ ...sharedPlan(), savedAt: Date.now() }))
    renderAnalyzer()
    await act(async () => {})
    expect(screen.queryByText('Último plan guardado')).not.toBeInTheDocument()
    expect(screen.getByText(/Pulsa «Analizar trimado»/)).toBeInTheDocument()
  })

  it('skips the last plan when it is in another language', async () => {
    localStorage.setItem(
      LAST_PLAN_KEY,
      JSON.stringify({ ...sharedPlan({ lang: 'en', result: '## Summary\n\nOld plan.\n' }), savedAt: Date.now() }),
    )
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true, writable: true })
    renderAnalyzer()
    await act(async () => {})
    expect(screen.queryByText('Último plan guardado')).not.toBeInTheDocument()
  })

  it('keeps the finished plan for the next offline visit', async () => {
    keyState.value = 'user-key'
    analyzeStream.fn.mockResolvedValue('## Resumen\n\nViento estable.\n')
    renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))

    await waitFor(() => expect(localStorage.getItem(LAST_PLAN_KEY)).not.toBeNull())
    const stored = JSON.parse(localStorage.getItem(LAST_PLAN_KEY) ?? '{}')
    expect(stored.result).toContain('Viento estable')
    expect(stored.lang).toBe('es')
    expect(stored.conditions).toMatchObject({
      boatType: 'monohull',
      windForce: 3,
      windAngle: 45,
      experience: 'intermediate',
      mode: 'manual',
    })
    expect(stored.savedAt).toBeGreaterThan(0)
  })

  it('does not keep the sample plan for offline use', () => {
    renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))
    expect(localStorage.getItem(LAST_PLAN_KEY)).toBeNull()
  })

  it('copies a link that carries the plan and its conditions', async () => {
    keyState.value = 'user-key'
    analyzeStream.fn.mockResolvedValue('## Resumen\n\nViento estable.\n')
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))
    fireEvent.click(await screen.findByRole('button', { name: 'Compartir' }))

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    const link = String(writeText.mock.calls[0]?.[0] ?? '')
    expect(link).toContain('#plan=')
    const decoded = await decodeSharedPlan(link.split('#plan=')[1] ?? '')
    expect(decoded?.result).toContain('Viento estable')
    expect(decoded?.lang).toBe('es')
    expect(decoded?.conditions).toMatchObject({
      windAngle: 45,
      windForce: 3,
      experience: 'intermediate',
      mode: 'manual',
    })
    expect(await screen.findByText('✓ Enlace copiado')).toBeInTheDocument()
  })

  it('copies the plan with its key settings as a JSON block', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    renderAnalyzer()
    fireEvent.click(screen.getByRole('button', { name: /Analizar trimado/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Copiar' }))

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    const text = String(writeText.mock.calls[0]?.[0] ?? '')
    expect(text).toContain('Cazar el **pajarín**')
    expect(text).toContain('```json')
    expect(text).not.toContain('TRIM_PLAN_JSON')
    const json = text.slice(text.indexOf('```json\n') + 8, text.lastIndexOf('\n```'))
    const parsed = JSON.parse(json) as { summary: string; mainsail: { item: string }[] }
    expect(parsed.summary.length).toBeGreaterThan(0)
    expect(parsed.mainsail[0]?.item).toBe('Pajarín')
  })
})
