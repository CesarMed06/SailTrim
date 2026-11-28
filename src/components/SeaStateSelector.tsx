import { useRef, useCallback, useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import type { DouglasScale } from '../types'

interface SeaStateSelectorProps {
  value?: DouglasScale
  onChange: (value?: DouglasScale) => void
}

const STATES: DouglasScale[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

const SEA_COLORS: Record<DouglasScale, string> = {
  0: 'from-sky-200 via-sky-100 to-blue-200',
  1: 'from-sky-300 via-cyan-200 to-blue-300',
  2: 'from-cyan-400 via-teal-300 to-cyan-500',
  3: 'from-teal-400 via-emerald-400 to-teal-500',
  4: 'from-emerald-400 via-lime-400 to-green-500',
  5: 'from-lime-400 via-yellow-400 to-amber-400',
  6: 'from-yellow-400 via-amber-400 to-orange-400',
  7: 'from-amber-500 via-orange-500 to-red-400',
  8: 'from-orange-500 via-rose-500 to-red-600',
  9: 'from-rose-600 via-red-700 to-fuchsia-700',
}

function SeaStateSelector({ value, onChange }: SeaStateSelectorProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const { t } = useTranslation()

  useEffect(() => {
    if (!dragging) return
    const cleanup = () => setDragging(false)
    window.addEventListener('pointerup', cleanup)
    return () => window.removeEventListener('pointerup', cleanup)
  }, [dragging])

  const getStateFromX = useCallback((clientX: number): DouglasScale => {
    if (!trackRef.current) return value ?? 0
    const rect = trackRef.current.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    return STATES[Math.round(ratio * 9)] ?? 0
  }, [value])

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    setDragging(true)
    trackRef.current?.setPointerCapture(e.pointerId)
    onChange(getStateFromX(e.clientX))
  }, [getStateFromX, onChange])

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragging) return
    onChange(getStateFromX(e.clientX))
  }, [dragging, getStateFromX, onChange])

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    const current = value ?? 3
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault()
      onChange(Math.min(9, current + 1) as DouglasScale)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault()
      onChange(Math.max(0, current - 1) as DouglasScale)
    } else if (e.key === 'Delete' || e.key === 'Backspace' || e.key === 'Escape') {
      onChange(undefined)
    }
  }, [value, onChange])

  const pct = ((value ?? 0) / 9) * 100

  return (
    <div className="select-none touch-none">
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={t('conditions.seaState')}
        aria-valuemin={0}
        aria-valuemax={9}
        aria-valuenow={value ?? 0}
        aria-valuetext={value !== undefined ? t(`douglas.${value}.label`) : t('conditions.seaNone')}
        className="relative h-14 cursor-pointer rounded-full overflow-hidden border border-ocean-700/30 bg-ocean-900/40 outline-none focus-visible:ring-2 focus-visible:ring-cyan-500/50"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={() => setDragging(false)}
        onKeyDown={handleKeyDown}
      >
        <div className={`absolute inset-0 bg-gradient-to-r ${value !== undefined ? SEA_COLORS[value] : 'from-ocean-800 to-ocean-700'} opacity-30 transition-all duration-500`} />

        <div className="absolute inset-0 flex items-center px-1">
          {STATES.map((state) => (
            <div key={state} className="flex-1 h-8 flex items-center justify-center relative">
              <div className={`w-px h-3 rounded-full transition-colors duration-300 ${
                value !== undefined && state <= value ? 'bg-white/40' : 'bg-white/10'
              }`} />
            </div>
          ))}
        </div>

        {value !== undefined ? (
          <div
            className="absolute top-1 bottom-1 w-6 transition-all duration-150 ease-out"
            style={{ left: `clamp(6px, calc(${pct}% - 12px), calc(100% - 30px))` }}
          >
            <div className="w-full h-full rounded-full bg-white shadow-lg shadow-black/30 border-2 border-ocean-200 flex items-center justify-center">
              <div className="w-1.5 h-5 rounded-full bg-ocean-800/50" />
            </div>
          </div>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="text-xs text-sail-500">{t('conditions.seaBarHint')}</span>
          </div>
        )}
      </div>

      <div className="mt-6 text-center space-y-2">
        {value !== undefined ? (
          <>
            <div className="flex items-baseline justify-center gap-3">
              <span className="text-5xl font-mono font-bold text-white tabular-nums">{value}</span>
              <span className="text-sm text-sail-500 uppercase tracking-widest">{t('douglas.scale')}</span>
            </div>
            <p className="text-xl font-display font-semibold text-white">{t(`douglas.${value}.label`)}</p>
            <p className="text-sail-400 text-sm max-w-xs mx-auto">{t(`douglas.${value}.description`)}</p>
                        <p className="flex items-center justify-center gap-1.5 text-xs text-sail-600 pt-1">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9.5c2-2 4-2 6 0s4 2 6 0 4-2 6 0" /><path d="M3 15.5c2-2 4-2 6 0s4 2 6 0 4-2 6 0" /></svg>
              {t(`douglas.${value}.height`)}
            </p>
            <button
              onClick={() => onChange(undefined)}
              className="text-[11px] text-sail-600 hover:text-cyan-400 underline underline-offset-2 transition-colors cursor-pointer"
            >
              {t('conditions.seaClear')}
            </button>
          </>
        ) : (
          <>
            <p className="text-xl font-display font-semibold text-sail-500">{t('conditions.seaNone')}</p>
            <p className="text-sail-700 text-sm max-w-xs mx-auto">{t('conditions.seaHint')}</p>
          </>
        )}
      </div>
    </div>
  )
}

export default SeaStateSelector
