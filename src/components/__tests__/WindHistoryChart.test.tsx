import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import i18n from '../../i18n'
import WindHistoryChart from '../WindHistoryChart'
import type { WindSample } from '../../lib/wind-history'

const SAMPLES: WindSample[] = [
  { time: 0, speedKnots: 10, direction: 45 },
  { time: 1000, speedKnots: 14, direction: 60 },
  { time: 2000, speedKnots: 12, direction: 50 },
]

beforeEach(async () => {
  await i18n.changeLanguage('es')
})

describe('WindHistoryChart', () => {
  it('invites the user to start the simulation when there is no data', () => {
    render(<WindHistoryChart samples={[]} />)
    expect(screen.getByText('Historial de viento')).toBeInTheDocument()
    expect(screen.getByText(/inicia la simulación/i)).toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('draws both series and names the chart for screen readers', () => {
    render(<WindHistoryChart samples={SAMPLES} />)
    const chart = screen.getByRole('img', { name: /media 12\.0 nudos, máxima 14\.0 nudos en 2 s/i })
    expect(chart.tagName.toLowerCase()).toBe('svg')
    expect(chart.querySelector('[data-wind-speed]')?.getAttribute('points')?.split(' ')).toHaveLength(3)
    expect(chart.querySelector('[data-wind-direction]')?.getAttribute('points')?.split(' ')).toHaveLength(3)
    expect(chart.querySelector('[data-wind-direction]')).toHaveAttribute('stroke-dasharray', '4 4')
    expect(chart.querySelector('[data-wind-last]')).not.toBeNull()
  })

  it('shows the average, maximum and window labels', () => {
    render(<WindHistoryChart samples={SAMPLES} />)
    expect(screen.getByText(/media 12\.0 kn/i)).toBeInTheDocument()
    expect(screen.getByText(/máx 14\.0 kn/i)).toBeInTheDocument()
    expect(screen.getByText(/últimos 2 s/i)).toBeInTheDocument()
    expect(screen.getByText('ahora')).toBeInTheDocument()
    expect(screen.getByText('Velocidad (kn)')).toBeInTheDocument()
    expect(screen.getByText('Dirección (°)')).toBeInTheDocument()
  })

  it('renders a single reading without a time span label', () => {
    const only = SAMPLES[0] as WindSample
    render(<WindHistoryChart samples={[only]} />)
    expect(screen.getByRole('img', { name: /media 10\.0 nudos, máxima 10\.0 nudos en 0 s/i })).toBeInTheDocument()
    expect(screen.queryByText(/últimos/i)).not.toBeInTheDocument()
  })
})
