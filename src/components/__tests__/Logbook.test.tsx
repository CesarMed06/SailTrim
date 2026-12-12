import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import { LogbookProvider } from '../../context/LogbookContext'
import Logbook from '../Logbook'

const STORAGE_KEY = 'sailtrim-logbook'

const clicks: { href: string; download: string }[] = []
let blobs: Blob[] = []
const originalClick = HTMLAnchorElement.prototype.click
const originalCreateObjectURL = URL.createObjectURL
const originalRevokeObjectURL = URL.revokeObjectURL

function stubDownload() {
  Object.defineProperty(URL, 'createObjectURL', {
    value: (blob: Blob) => {
      blobs.push(blob)
      return 'blob:test'
    },
    configurable: true,
    writable: true,
  })
  Object.defineProperty(URL, 'revokeObjectURL', { value: () => {}, configurable: true, writable: true })
  HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
    clicks.push({ href: this.href, download: this.download })
  }
}

const entry = {
  id: 'log-1',
  createdAt: new Date('2026-05-02T10:30:00').getTime(),
  boatType: 'monohull',
  windForce: 4,
  windAngle: 45,
  experience: 'intermediate',
  mode: 'manual',
  summary: 'Viento estable, mar plana',
  plan: '## Resumen\n\nViento estable, mar plana.',
  note: '',
}

function renderLogbook() {
  return render(
    <LogbookProvider>
      <Logbook />
    </LogbookProvider>,
  )
}

beforeEach(async () => {
  await i18n.changeLanguage('es')
  localStorage.clear()
  clicks.length = 0
  blobs = []
  stubDownload()
})

afterEach(async () => {
  await new Promise((resolve) => window.setTimeout(resolve, 0))
  HTMLAnchorElement.prototype.click = originalClick
  Object.defineProperty(URL, 'createObjectURL', { value: originalCreateObjectURL, configurable: true, writable: true })
  Object.defineProperty(URL, 'revokeObjectURL', { value: originalRevokeObjectURL, configurable: true, writable: true })
})

describe('Logbook', () => {
  it('shows the empty state', () => {
    renderLogbook()
    expect(screen.getByText('Todavía no has guardado ningún trimado')).toBeInTheDocument()
  })

  it('lists a saved entry with its conditions', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]))
    renderLogbook()
    expect(screen.getByText('Viento estable, mar plana')).toBeInTheDocument()
    expect(screen.getByText(/45° Ceñida abierta · F4/)).toBeInTheDocument()
  })

  it('opens the saved plan', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]))
    renderLogbook()
    fireEvent.click(screen.getByRole('button', { name: 'Ver plan' }))
    expect(screen.getByRole('heading', { name: 'Resumen' })).toBeInTheDocument()
  })

  it('shows the key settings of a saved structured plan without the raw JSON', () => {
    const structured = {
      ...entry,
      plan: '## Resumen\n\nViento estable.\n\n<!--TRIM_PLAN_JSON-->\n{"summary":"Estable","mainsail":[{"item":"Cunningham","setting":"Flojo","reason":"Poca bolsa"}],"headsail":[],"rigging":[],"crew":[],"safety":["Chaleco puesto"]}',
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify([structured]))
    renderLogbook()
    fireEvent.click(screen.getByRole('button', { name: 'Ver plan' }))
    expect(screen.getByRole('heading', { name: 'Resumen' })).toBeInTheDocument()
    expect(screen.getByText('Ajustes clave')).toBeInTheDocument()
    expect(screen.getByText('Cunningham')).toBeInTheDocument()
    expect(screen.getByText('Chaleco puesto')).toBeInTheDocument()
    expect(screen.queryByText(/TRIM_PLAN_JSON/)).not.toBeInTheDocument()
    expect(screen.queryByText(/"summary"/)).not.toBeInTheDocument()
  })

  it('keeps the note in storage', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]))
    renderLogbook()
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Cunningham flojo' } })
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    expect(stored[0].note).toBe('Cunningham flojo')
  })

  it('asks before deleting an entry', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]))
    renderLogbook()
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }))
    expect(screen.getByText('Viento estable, mar plana')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '¿Eliminar del todo?' }))
    expect(screen.getByText('Todavía no has guardado ningún trimado')).toBeInTheDocument()
  })

  it('downloads the logbook as markdown', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]))
    renderLogbook()
    fireEvent.click(screen.getByRole('button', { name: 'Descargar Markdown' }))
    expect(clicks).toHaveLength(1)
    expect(clicks[0]!.download).toMatch(/^sailtrim-logbook-\d{4}-\d{2}-\d{2}\.md$/)
    expect(clicks[0]!.href).toBe('blob:test')
    const text = await blobs[0]!.text()
    expect(text).toContain('# Tu bitácora de trimado')
    expect(text).toContain('Monocasco / Velero')
    expect(text).toContain('**Resumen:** Viento estable, mar plana')
    expect(text).toContain('### Resumen')
  })

  it('downloads the logbook as json', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]))
    renderLogbook()
    fireEvent.click(screen.getByRole('button', { name: 'Descargar JSON' }))
    expect(clicks).toHaveLength(1)
    expect(clicks[0]!.download).toMatch(/^sailtrim-logbook-\d{4}-\d{2}-\d{2}\.json$/)
    const data = JSON.parse(await blobs[0]!.text())
    expect(data.app).toBe('SailTrim')
    expect(data.entries).toHaveLength(1)
    expect(data.entries[0].windAngle).toBe(45)
    expect(data.entries[0].plan).toBe('## Resumen\n\nViento estable, mar plana.')
  })
})
