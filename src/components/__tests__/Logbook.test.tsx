import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import { LogbookProvider } from '../../context/LogbookContext'
import Logbook from '../Logbook'

const STORAGE_KEY = 'sailtrim-logbook'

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
})
