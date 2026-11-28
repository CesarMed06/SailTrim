import { useRef, useCallback, useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import type { BeaufortForce } from '../types'

interface BeaufortPickerProps {
  value: BeaufortForce
  onChange: (value: BeaufortForce) => void
}

const FORCES: BeaufortForce[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

const FORCE_COLORS: Record<number, string> = {
  0: 'from-sky-300 via-sky-200 to-blue-200',
  1: 'from-sky-400 via-sky-300 to-blue-300',
  2: 'from-cyan-400 via-sky-400 to-blue-400',
  3: 'from-emerald-400 via-teal-400 to-cyan-400',
  4: 'from-lime-400 via-green-400 to-emerald-400',
  5: 'from-yellow-400 via-amber-400 to-orange-400',
  6: 'from-amber-400 via-orange-400 to-orange-500',
  7: 'from-orange-400 via-orange-500 to-red-400',
  8: 'from-orange-500 via-red-500 to-red-600',
  9: 'from-red-500 via-red-600 to-rose-600',
  10: 'from-red-600 via-rose-600 to-rose-700',
  11: 'from-red-700 via-rose-700 to-fuchsia-700',
  12: 'from-red-800 via-fuchsia-800 to-purple-800',
}

function BeaufortPicker({ value, onChange }: BeaufortPickerProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const { t } = useTranslation()

  useEffect(() => {
    if (!dragging) return
    const cleanup = () => setDragging(false)
    window.addEventListener('pointerup', cleanup)
    return () => window.removeEventListener('pointerup', cleanup)
  }, [dragging])

  const getForceFromX = useCallback((clientX: number): BeaufortForce => {
    if (!trackRef.current) return value
    const rect = trackRef.current.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    const idx = Math.round(ratio * 12)
    return FORCES[idx] ?? value
  }, [value])

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    setDragging(true)
    trackRef.current?.setPointerCapture(e.pointerId)
    onChange(getForceFromX(e.clientX))
  }, [getForceFromX, onChange])

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragging) return
    onChange(getForceFromX(e.clientX))
  }, [dragging, getForceFromX, onChange])

  const handlePointerUp = useCallback(() => setDragging(false), [])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      onChange(Math.min(12, value + 1) as BeaufortForce)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      onChange(Math.max(0, value - 1) as BeaufortForce)
    } else if (e.key === 'Home') {
      e.preventDefault()
      onChange(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      onChange(12)
    }
  }, [value, onChange])

  const info = t(`beaufort.${value}`, { returnObjects: true }) as { label: string; description: string; windSpeed: string; seaState: string }

  return (
    <div className="select-none touch-none">
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={t('conditions.windForce')}
        aria-valuemin={0}
        aria-valuemax={12}
        aria-valuenow={value}
        aria-valuetext={`${value} Beaufort · ${info.label}`}
        className="relative h-14 cursor-pointer rounded-full overflow-hidden border border-ocean-700/30 bg-ocean-900/40 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/50"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onKeyDown={handleKeyDown}
      >
        <div className={`absolute inset-0 bg-gradient-to-r ${FORCE_COLORS[value]} opacity-30 transition-all duration-500`} />

        <div className="absolute inset-0 flex items-center px-1">
          {FORCES.map((f) => (
            <div
              key={f}
              className="flex-1 h-8 flex items-center justify-center relative"
            >
              <div className={`w-px h-3 rounded-full transition-colors duration-300 ${
                f <= value ? 'bg-white/40' : 'bg-white/10'
              }`} />
            </div>
          ))}
        </div>

        <div
          className="absolute top-1 bottom-1 w-6 transition-all duration-150 ease-out"
          style={{ left: `clamp(6px, calc(${(value / 12) * 100}% - 12px), calc(100% - 30px))` }}
        >
          <div className="w-full h-full rounded-full bg-white shadow-lg shadow-black/30 border-2 border-ocean-200 flex items-center justify-center">
            <div className="w-1.5 h-5 rounded-full bg-ocean-800/50" />
          </div>
        </div>
      </div>

      <div className="mt-6 text-center space-y-2">
        <div className="flex items-baseline justify-center gap-3">
          <span className="text-5xl font-mono font-bold text-white tabular-nums">{value}</span>
          <span className="text-sm text-sail-500 uppercase tracking-widest">Beaufort</span>
        </div>
        <p className="text-xl font-display font-semibold text-white">{info.label}</p>
        <p className="text-sail-400 text-sm max-w-xs mx-auto">{info.description}</p>
        <div className="flex flex-wrap justify-center gap-4 text-xs text-sail-600 pt-1">
          <span className="flex items-center gap-1.5">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2" /></svg>
            {info.windSpeed}
          </span>
          <span className="flex items-center gap-1.5">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9.5c2-2 4-2 6 0s4 2 6 0 4-2 6 0" /><path d="M3 15.5c2-2 4-2 6 0s4 2 6 0 4-2 6 0" /></svg>
            {info.seaState}
          </span>
        </div>
      </div>
    </div>
  )
}

export default BeaufortPicker
