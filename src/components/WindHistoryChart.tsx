import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { speedScaleMax, windHistoryStats, type WindSample } from '../lib/wind-history'

interface WindHistoryChartProps {
  samples: WindSample[]
  className?: string
}

const WIDTH = 600
const HEIGHT = 190
const PAD_LEFT = 34
const PAD_RIGHT = 34
const PAD_TOP = 14
const PAD_BOTTOM = 24
const PLOT_WIDTH = WIDTH - PAD_LEFT - PAD_RIGHT
const PLOT_HEIGHT = HEIGHT - PAD_TOP - PAD_BOTTOM
const PLOT_BOTTOM = PAD_TOP + PLOT_HEIGHT
const SPEED_COLOR = '#22d3ee'
const DIRECTION_COLOR = '#fbbf24'

function coord(value: number): string {
  return value.toFixed(1)
}

function WindHistoryChart({ samples, className = '' }: WindHistoryChartProps) {
  const { t } = useTranslation()
  const gradientId = `wind-history-fill-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const stats = windHistoryStats(samples)

  if (!stats) {
    return (
      <div className={`bg-ocean-950/60 rounded-2xl p-4 border border-ocean-800/20 ${className}`} data-wind-history="empty">
        <h3 className="text-sail-200 text-sm font-semibold mb-2">{t('windHistory.title')}</h3>
        <div className="rounded-xl border border-dashed border-ocean-800/40 py-8 text-center text-sail-600 text-sm">
          {t('windHistory.empty')}
        </div>
      </div>
    )
  }

  const first = samples[0]
  const last = samples[samples.length - 1]
  if (!first || !last) return null

  const maxSpeed = speedScaleMax(stats.maxSpeed)
  const spanMs = last.time - first.time
  const xFor = (sample: WindSample): number => {
    if (samples.length === 1 || spanMs <= 0) return PAD_LEFT + PLOT_WIDTH / 2
    return PAD_LEFT + ((sample.time - first.time) / spanMs) * PLOT_WIDTH
  }
  const ySpeed = (speed: number): number =>
    PLOT_BOTTOM - (Math.max(0, Math.min(maxSpeed, speed)) / maxSpeed) * PLOT_HEIGHT
  const yDirection = (direction: number): number =>
    PLOT_BOTTOM - (Math.max(0, Math.min(360, direction)) / 360) * PLOT_HEIGHT

  const speedPoints = samples.map((sample) => `${coord(xFor(sample))},${coord(ySpeed(sample.speedKnots))}`).join(' ')
  const directionPoints = samples
    .map((sample) => `${coord(xFor(sample))},${coord(yDirection(sample.direction))}`)
    .join(' ')
  const areaPath = `M ${coord(xFor(first))} ${PLOT_BOTTOM} L ${samples
    .map((sample) => `${coord(xFor(sample))} ${coord(ySpeed(sample.speedKnots))}`)
    .join(' L ')} L ${coord(xFor(last))} ${PLOT_BOTTOM} Z`
  const midY = PAD_TOP + PLOT_HEIGHT / 2
  const lastX = xFor(last)
  const lastY = ySpeed(last.speedKnots)
  const ariaLabel = t('windHistory.ariaLabel', {
    average: stats.averageSpeed.toFixed(1),
    max: stats.maxSpeed.toFixed(1),
    seconds: stats.durationSeconds,
  })

  return (
    <div className={`bg-ocean-950/60 rounded-2xl p-4 border border-ocean-800/20 ${className}`} data-wind-history="chart">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
        <div>
          <h3 className="text-sail-200 text-sm font-semibold">{t('windHistory.title')}</h3>
          <p className="text-sail-600 text-xs mt-0.5">
            {t('windHistory.average', { value: stats.averageSpeed.toFixed(1) })} ·{' '}
            {t('windHistory.max', { value: stats.maxSpeed.toFixed(1) })}
            {stats.durationSeconds > 0 ? ` · ${t('windHistory.window', { seconds: stats.durationSeconds })}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-sail-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 rounded-full bg-cyan-400" aria-hidden="true" />
            {t('windHistory.speedLegend')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block w-4 border-t border-dashed border-amber-400" aria-hidden="true" />
            {t('windHistory.directionLegend')}
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full h-auto" role="img" aria-label={ariaLabel}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={SPEED_COLOR} stopOpacity="0.32" />
            <stop offset="100%" stopColor={SPEED_COLOR} stopOpacity="0" />
          </linearGradient>
        </defs>

        {[PAD_TOP, midY, PLOT_BOTTOM].map((y) => (
          <line
            key={y}
            x1={PAD_LEFT}
            y1={y}
            x2={WIDTH - PAD_RIGHT}
            y2={y}
            stroke="rgba(148, 163, 184, 0.16)"
            strokeWidth="1"
          />
        ))}

        <g fontFamily="JetBrains Mono, monospace" fontSize="10" fill="#94a3b8">
          <text x={PAD_LEFT - 6} y={PAD_TOP + 4} textAnchor="end">
            {maxSpeed}
          </text>
          <text x={PAD_LEFT - 6} y={midY + 3} textAnchor="end" fill="#64748b" fontSize="9">
            {maxSpeed / 2}
          </text>
          <text x={PAD_LEFT - 6} y={PLOT_BOTTOM + 3} textAnchor="end">
            0
          </text>
          <text x={WIDTH - PAD_RIGHT + 6} y={PAD_TOP + 4} textAnchor="start">
            360°
          </text>
          <text x={WIDTH - PAD_RIGHT + 6} y={midY + 3} textAnchor="start" fill="#64748b" fontSize="9">
            180°
          </text>
          <text x={WIDTH - PAD_RIGHT + 6} y={PLOT_BOTTOM + 3} textAnchor="start">
            0°
          </text>
          <text x={PAD_LEFT} y={HEIGHT - 6} textAnchor="start" fill="#64748b">
            {stats.durationSeconds > 0 ? `-${stats.durationSeconds} s` : ''}
          </text>
          <text x={WIDTH - PAD_RIGHT} y={HEIGHT - 6} textAnchor="end" fill="#64748b">
            {t('windHistory.now')}
          </text>
        </g>

        <path d={areaPath} fill={`url(#${gradientId})`} />
        <polyline
          data-wind-direction
          points={directionPoints}
          fill="none"
          stroke={DIRECTION_COLOR}
          strokeWidth="1.5"
          strokeDasharray="4 4"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.85"
        />
        <polyline
          data-wind-speed
          points={speedPoints}
          fill="none"
          stroke={SPEED_COLOR}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle data-wind-last cx={coord(lastX)} cy={coord(lastY)} r="3.2" fill={SPEED_COLOR} stroke="#06141b" strokeWidth="1.5" />
      </svg>
    </div>
  )
}

export default WindHistoryChart
