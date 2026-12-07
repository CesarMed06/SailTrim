import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useTrim } from '../context/trim-context'
import { useLogbook } from '../context/logbook-context'
import { analyzeTrimStream, getApiKey, getEffectiveConditions, type EffectiveConditions } from '../lib/gemini'
import { describeCut } from '../lib/gemini-client'
import { MarkdownText } from './MarkdownText'
import { getSamplePlan } from '../data/sample-plan'
import { splitTrimPlan } from '../lib/trim-plan'
import { summarize, type LogConditions } from '../lib/logbook'
import { buildShareLink, decodeSharedPlan, readShareToken, type PlanSnapshot } from '../lib/plan-share'
import { readLastPlan, writeLastPlan } from '../lib/last-plan'
import { getCurrentLanguage, switchLanguage } from '../i18n'

type Status = 'idle' | 'loading' | 'success' | 'error'

const INTERVAL_OPTIONS = [30, 60, 120, 300]

function formatInterval(sec: number): string {
  if (sec < 60) return `${sec} s`
  if (sec === 60) return '1 min'
  return `${sec / 60} min`
}

type ForeignPlan =
  | { kind: 'shared'; conditions: LogConditions }
  | { kind: 'offline'; conditions: LogConditions; savedAt: number }

function conditionsFromEffective(effective: EffectiveConditions): LogConditions {
  return {
    boatType: effective.boatType,
    windForce: effective.force,
    windAngle: effective.angle,
    seaState: effective.seaState,
    experience: effective.experience,
    mode: effective.mode,
  }
}

interface TrimAnalyzerProps {
  onOpenApiKey: () => void
}

function TrimAnalyzer({ onOpenApiKey }: TrimAnalyzerProps) {
  const { conditions, mode, liveWind } = useTrim()
  const [status, setStatus] = useState<Status>('idle')
  const [result, setResult] = useState('')
  const [error, setError] = useState('')
  const [warning, setWarning] = useState('')
  const [auto, setAuto] = useState(false)
  const [intervalSec, setIntervalSec] = useState(60)
  const [copied, setCopied] = useState(false)
  const [resultKey, setResultKey] = useState(0)
  const [refreshing, setRefreshing] = useState(false)
  const [streaming, setStreaming] = useState(false)
  const [sample, setSample] = useState(false)
  const [clearedForLanguage, setClearedForLanguage] = useState(false)
  const [saved, setSaved] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [foreign, setForeign] = useState<ForeignPlan | null>(null)
  const [linkState, setLinkState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const [linkError, setLinkError] = useState(false)
  const { addEntry } = useLogbook()
  const loadingRef = useRef(false)
  const autoRef = useRef(auto)
  const statusRef = useRef(status)
  const sampleRef = useRef(sample)
  const resultRef = useRef(result)
  const runGen = useRef(0)
  const abortRef = useRef<AbortController | null>(null)
  const streamBuffer = useRef('')
  const streamTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingPlanRef = useRef<PlanSnapshot | null>(null)
  const lastConditionsRef = useRef<LogConditions | null>(null)
  const resultBoxRef = useRef<HTMLDivElement | null>(null)
  const linkErrorRef = useRef<HTMLDivElement | null>(null)
  const { t, i18n } = useTranslation()
  const isEn = i18n.language === 'en'
  const { markdown, plan } = useMemo(() => splitTrimPlan(result), [result])

  useEffect(() => {
    autoRef.current = auto
  }, [auto])

  useEffect(() => {
    statusRef.current = status
  }, [status])

  useEffect(() => {
    sampleRef.current = sample
  }, [sample])

  useEffect(() => {
    resultRef.current = result
  }, [result])

  useEffect(() => {
    setSaved(false)
  }, [resultKey])

  useEffect(() => {
    return () => {
      if (streamTimer.current) clearTimeout(streamTimer.current)
    }
  }, [])

  const effective = useMemo(
    () => getEffectiveConditions(conditions, mode, liveWind),
    [conditions, mode, liveWind],
  )

  const effectiveRef = useRef(effective)
  useEffect(() => {
    effectiveRef.current = effective
  }, [effective])

  const liveWindRef = useRef(liveWind)
  useEffect(() => {
    liveWindRef.current = liveWind
  }, [liveWind])

  const hasData = mode === 'manual' || liveWind !== null

  useEffect(() => {
    if (!loadingRef.current) {
      setElapsed(0)
      return
    }
    const start = Date.now()
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000)
    return () => clearInterval(id)
  }, [status, streaming])

  const runAnalysis = useCallback(async (keepCurrent = false) => {
    if (loadingRef.current) return
    const current = effectiveRef.current
    if (current.mode !== 'manual' && !liveWindRef.current) return
    const apiKey = getApiKey()
    if (!apiKey) {
      setError('')
      setWarning('')
      setForeign(null)
      setResult(getSamplePlan(i18n.language))
      setResultKey((k) => k + 1)
      setSample(true)
      setStatus('success')
      return
    }

    setSample(false)
    setClearedForLanguage(false)
    setForeign(null)
    lastConditionsRef.current = conditionsFromEffective(current)
    loadingRef.current = true
    const keepResult = keepCurrent && statusRef.current === 'success' && !sampleRef.current
    if (keepResult) {
      setRefreshing(true)
    } else {
      setStatus('loading')
      setResult('')
    }
    setError('')
    setWarning('')
    setStreaming(true)
    setResultKey((k) => k + 1)
    streamBuffer.current = ''
    const gen = ++runGen.current
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const stopStream = () => {
      if (streamTimer.current) clearTimeout(streamTimer.current)
      streamTimer.current = null
    }
    try {
      const text = await analyzeTrimStream(current, apiKey, (partial) => {
        if (gen !== runGen.current) return
        streamBuffer.current = partial
        if (streamTimer.current) return
        streamTimer.current = setTimeout(() => {
          streamTimer.current = null
          if (gen !== runGen.current) return
          setResult(streamBuffer.current)
          setStatus('success')
        }, 120)
      }, controller.signal)
      stopStream()
      if (gen !== runGen.current) return
      setResult(text)
      setStatus('success')
    } catch (err) {
      stopStream()
      if (gen !== runGen.current) return
      const partial = streamBuffer.current
      if (partial) {
        setResult(partial)
        setStatus('success')
        setWarning(describeCut(err))
      } else {
        setError(err instanceof Error ? err.message : 'Error inesperado al analizar')
        setResult('')
        setStatus('error')
      }
    } finally {
      if (gen === runGen.current) {
        abortRef.current = null
        loadingRef.current = false
        setRefreshing(false)
        setStreaming(false)
      }
    }
  }, [i18n])

  const stopAnalysis = useCallback(() => {
    runGen.current += 1
    abortRef.current?.abort()
    abortRef.current = null
    if (streamTimer.current) {
      clearTimeout(streamTimer.current)
      streamTimer.current = null
    }
    streamBuffer.current = ''
    loadingRef.current = false
    setStreaming(false)
    setRefreshing(false)
  }, [])

  const applyPlan = useCallback((snapshot: PlanSnapshot, origin: ForeignPlan) => {
    resultRef.current = snapshot.result
    setResult(snapshot.result)
    setResultKey((k) => k + 1)
    setError('')
    setWarning('')
    setSample(false)
    setClearedForLanguage(false)
    setForeign(origin)
    setStatus('success')
  }, [])

  useEffect(() => {
    if (!auto || mode === 'manual') return
    runAnalysis(true)
    const id = setInterval(() => runAnalysis(true), intervalSec * 1000)
    return () => clearInterval(id)
  }, [auto, mode, runAnalysis, intervalSec])

  useEffect(() => {
    const pending = pendingPlanRef.current
    pendingPlanRef.current = null
    const hadPlan = resultRef.current !== ''
    const wasLoading = loadingRef.current
    stopAnalysis()
    setForeign(null)
    if (pending && pending.lang === i18n.language) {
      applyPlan(pending, { kind: 'shared', conditions: pending.conditions })
      return
    }
    resultRef.current = ''
    setResult('')
    setError('')
    setWarning('')
    setSample(false)
    setClearedForLanguage((prev) => prev || hadPlan || wasLoading)
    setStatus('idle')
  }, [i18n.language, applyPlan, stopAnalysis])

  useEffect(() => {
    if (status !== 'success' || streaming || sample || foreign || !result) return
    const lastConditions = lastConditionsRef.current
    if (!lastConditions) return
    writeLastPlan({
      lang: i18n.language === 'en' ? 'en' : 'es',
      result,
      conditions: lastConditions,
    })
  }, [status, streaming, sample, foreign, result, i18n.language])

  useEffect(() => {
    if (foreign?.kind !== 'shared') return
    const node = resultBoxRef.current
    if (!node || typeof node.scrollIntoView !== 'function') return
    const reduce =
      typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    node.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
  }, [foreign])

  useEffect(() => {
    if (!linkError) return
    const node = linkErrorRef.current
    if (!node || typeof node.scrollIntoView !== 'function') return
    node.scrollIntoView({ block: 'center' })
  }, [linkError])

  useEffect(() => {
    let cancelled = false
    const openShared = (snapshot: PlanSnapshot) => {
      stopAnalysis()
      if (snapshot.lang !== getCurrentLanguage()) {
        pendingPlanRef.current = snapshot
        switchLanguage(snapshot.lang)
        return
      }
      applyPlan(snapshot, { kind: 'shared', conditions: snapshot.conditions })
    }
    const loadHash = async (): Promise<boolean> => {
      const token = readShareToken(window.location.hash)
      if (!token) return false
      const shared = await decodeSharedPlan(token)
      if (cancelled) return false
      if (!shared) {
        setLinkError(true)
        return false
      }
      setLinkError(false)
      try {
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
      } catch {
      }
      openShared(shared)
      return true
    }
    const boot = async () => {
      const loaded = await loadHash()
      if (loaded || cancelled || navigator.onLine) return
      const last = readLastPlan()
      if (last && last.lang === getCurrentLanguage()) {
        applyPlan(last, { kind: 'offline', conditions: last.conditions, savedAt: last.savedAt })
      }
    }
    void boot()
    const onHash = () => {
      void loadHash()
    }
    window.addEventListener('hashchange', onHash)
    return () => {
      cancelled = true
      window.removeEventListener('hashchange', onHash)
    }
  }, [applyPlan, stopAnalysis])

  const saveToLogbook = useCallback(() => {
    const split = splitTrimPlan(result)
    addEntry({
      ...(foreign?.conditions ?? conditionsFromEffective(effective)),
      summary: summarize(split.markdown, split.plan?.summary ?? ''),
      plan: result,
    })
    setSaved(true)
  }, [addEntry, effective, foreign, result])

  const copyResult = useCallback(async () => {
    const split = splitTrimPlan(result)
    const payload = split.plan
      ? `${split.markdown}\n\n\`\`\`json\n${JSON.stringify(split.plan, null, 2)}\n\`\`\``
      : split.markdown
    try {
      await navigator.clipboard.writeText(payload)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
    }
  }, [result])

  const sharePlan = useCallback(async () => {
    const snapshot: PlanSnapshot = {
      lang: i18n.language === 'en' ? 'en' : 'es',
      result,
      conditions: foreign?.conditions ?? conditionsFromEffective(effective),
    }
    try {
      const link = await buildShareLink(snapshot, window.location.href)
      await navigator.clipboard.writeText(link)
      setLinkState('copied')
      setTimeout(() => setLinkState('idle'), 1500)
    } catch {
      setLinkState('failed')
      setTimeout(() => setLinkState('idle'), 3000)
    }
  }, [effective, foreign, i18n.language, result])

  const conditionsLine = (value: LogConditions): string => {
    const sea = value.seaState === undefined ? null : t(`douglas.${value.seaState}.label`)
    return [
      t(`boatTypes.${value.boatType}`),
      `${value.windAngle}° ${t(`windAngles.${value.windAngle}.short`)}`,
      `F${value.windForce}`,
      sea,
      t(`experience.${value.experience}`),
    ]
      .filter(Boolean)
      .join(' · ')
  }
  const foreignLine = foreign ? conditionsLine(foreign.conditions) : ''

  return (
    <div className="mt-10">
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
        <button
          onClick={() => runAnalysis()}
          disabled={!hasData || status === 'loading'}
          className="flex-1 relative px-8 py-4 bg-gradient-to-r from-cyan-500 to-wind-500 hover:from-cyan-400 hover:to-wind-400 text-white font-bold text-lg rounded-2xl transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-cyan-500/25 hover:shadow-cyan-500/40 active:scale-[0.98] overflow-hidden"
        >
          <span className="relative z-10 flex items-center justify-center gap-2">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
            {t('trimAnalyzer.analyze')}
          </span>
        </button>

        {mode !== 'manual' && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setAuto((prev) => !prev)}
              className={`flex items-center justify-center gap-2 px-5 py-4 rounded-2xl border text-sm font-semibold transition-all duration-300 active:scale-[0.98] ${
                auto
                  ? 'bg-green-500/15 border-green-500/40 text-green-300 shadow-lg shadow-green-500/10'
                  : 'border-ocean-700/40 text-sail-500 hover:text-sail-300 hover:border-ocean-600/50'
              }`}
              aria-pressed={auto}
            >
              <span
                className={`relative inline-flex h-2 w-2 rounded-full ${
                  auto ? 'bg-green-400 animate-pulse' : 'bg-sail-600'
                }`}
              />
              {auto ? t('trimAnalyzer.continuousActive') : t('trimAnalyzer.continuousOff')}
            </button>
            {auto && (
              <select
                value={intervalSec}
                onChange={(e) => setIntervalSec(Number(e.target.value))}
                aria-label={t('trimAnalyzer.intervalLabel')}
                className="bg-ocean-950/70 border border-ocean-700/40 rounded-xl px-3 py-3.5 text-sm text-sail-300 focus:border-green-500/40 transition-all"
              >
                {INTERVAL_OPTIONS.map((sec) => (
                  <option key={sec} value={sec} className="bg-ocean-900">
                    {t('trimAnalyzer.updatesEvery', { interval: formatInterval(sec) })}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
      </div>

      {linkError && (
        <div
          ref={linkErrorRef}
          role="status"
          className="mt-6 scroll-mt-24 flex items-start gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-5 py-4 animate-fade-in"
        >
          <span className="shrink-0 text-lg leading-none">⚠️</span>
          <div>
            <p className="text-sm font-semibold text-amber-300">{t('trimAnalyzer.linkInvalidTitle')}</p>
            <p className="mt-1 text-xs leading-relaxed text-sail-500">{t('trimAnalyzer.linkInvalid')}</p>
          </div>
        </div>
      )}

      {!hasData && (
        <p className="text-center text-amber-400/90 text-sm mt-4">
          {mode === 'demo'
            ? t('trimAnalyzer.activateSim')
            : t('trimAnalyzer.connectNmea')}
        </p>
      )}

      {clearedForLanguage && !result && (
        <div role="status" className="mt-6 flex items-start gap-3 rounded-2xl border border-cyan-500/25 bg-cyan-500/5 px-5 py-4 animate-fade-in">
          <span className="shrink-0 text-lg leading-none">ℹ️</span>
          <div>
            <p className="text-sm font-semibold text-cyan-300">{t('trimAnalyzer.languageClearedTitle')}</p>
            <p className="mt-1 text-xs leading-relaxed text-sail-500">{t('trimAnalyzer.languageCleared')}</p>
          </div>
        </div>
      )}

      {status === 'loading' && !result && (
        <div role="status" aria-live="polite" className="mt-6 bg-ocean-950/60 border border-ocean-800/30 rounded-3xl px-6 py-16 md:py-24 flex flex-col items-center justify-center animate-fade-in">
          <div className="relative w-24 h-24 md:w-28 md:h-28">
            <div className="absolute inset-0 rounded-full border-4 border-ocean-800 border-t-cyan-400 animate-spin" />
            <div className="absolute inset-0 flex items-center justify-center text-4xl md:text-5xl">⛵</div>
          </div>
          <p className="mt-7 text-cyan-300 font-semibold text-xl md:text-2xl animate-pulse">{t('trimAnalyzer.consulting')}</p>
          <p className="text-sail-500 text-sm md:text-base mt-2">{t('trimAnalyzer.analyzingDetail')}</p>
          {elapsed > 0 && (
            <p aria-hidden="true" className="text-sail-600 text-sm mt-4">{t('trimAnalyzer.waiting', { seconds: elapsed })}</p>
          )}
        </div>
      )}

      {status === 'error' && (
        <div className="mt-6 bg-red-500/10 border border-red-500/20 rounded-2xl p-5 flex items-start gap-3 animate-fade-in">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-400 shrink-0 mt-0.5">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <div className="flex-1">
            <p className="text-red-400 font-medium text-sm">{error}</p>
            <p className="text-sail-600 text-xs mt-1">
              {t('trimAnalyzer.errorCheckKey')}
            </p>
          </div>
          <button
            onClick={() => runAnalysis()}
            className="shrink-0 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-300 text-sm font-semibold rounded-xl transition-all"
          >
            {t('trimAnalyzer.retry')}
          </button>
        </div>
      )}

      {result && (status === 'success' || status === 'loading') && (
        <div ref={resultBoxRef} className="mt-6 scroll-mt-24 bg-ocean-950/60 border border-cyan-500/20 rounded-2xl p-6 md:p-8 animate-slide-up">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-2 text-cyan-400 text-xs font-semibold tracking-widest uppercase">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                </svg>
                {t('trimAnalyzer.planTitle')}
              </span>
              {(auto || refreshing || streaming) && (
                <span className="flex items-center gap-1.5 text-[10px] font-medium text-sail-600">
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      streaming ? 'bg-cyan-400 animate-ping' : refreshing ? 'bg-amber-400 animate-ping' : 'bg-green-400 animate-pulse'
                    }`}
                  />
                  {streaming
                    ? t('trimAnalyzer.writing')
                    : refreshing
                      ? t('trimAnalyzer.updating')
                      : t('trimAnalyzer.updatesEvery', { interval: formatInterval(intervalSec) })}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              {!sample && !streaming && (
                <button
                  onClick={saveToLogbook}
                  disabled={saved}
                  className="flex items-center gap-1.5 text-xs font-medium transition-colors disabled:cursor-default text-sail-600 hover:text-cyan-300 disabled:text-green-400"
                >
                  {saved ? t('trimAnalyzer.savedPlan') : t('trimAnalyzer.savePlan')}
                </button>
              )}
              {!sample && !streaming && (
                <button
                  onClick={sharePlan}
                  className="flex items-center gap-1.5 text-xs font-medium transition-colors text-sail-600 hover:text-sail-300"
                >
                  {linkState === 'copied' ? (
                    <span className="text-green-400">{t('trimAnalyzer.linkCopied')}</span>
                  ) : linkState === 'failed' ? (
                    <span className="text-red-400">{t('trimAnalyzer.linkFailed')}</span>
                  ) : (
                    <>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                      </svg>
                      {t('trimAnalyzer.share')}
                    </>
                  )}
                </button>
              )}
              <button
                onClick={copyResult}
                className="flex items-center gap-1.5 text-sail-600 hover:text-sail-300 text-xs font-medium transition-colors"
              >
                {copied ? (
                  <span className="text-green-400">{t('trimAnalyzer.copied')}</span>
                ) : (
                  <>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                    </svg>
                    {t('trimAnalyzer.copy')}
                  </>
                )}
              </button>
            </div>
          </div>

          {foreign?.kind === 'shared' && (
            <div role="status" className="mb-5 flex items-start gap-3 rounded-2xl border border-cyan-500/25 bg-cyan-500/5 px-4 py-3">
              <span className="shrink-0 text-lg leading-none">🔗</span>
              <div>
                <p className="text-sm font-semibold text-cyan-300">{t('trimAnalyzer.sharedBadge')}</p>
                <p className="mt-1 text-xs leading-relaxed text-sail-500">{t('trimAnalyzer.sharedNotice')}</p>
                <p className="mt-1.5 text-xs font-medium text-sail-300">{foreignLine}</p>
              </div>
            </div>
          )}

          {foreign?.kind === 'offline' && (
            <div role="status" className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-3">
              <span className="shrink-0 text-lg leading-none">⚓</span>
              <div>
                <p className="text-sm font-semibold text-amber-300">{t('trimAnalyzer.offlineBadge')}</p>
                <p className="mt-1 text-xs leading-relaxed text-sail-500">
                  {t('trimAnalyzer.offlineNotice', {
                    date: new Date(foreign.savedAt).toLocaleString(isEn ? 'en-GB' : 'es-ES', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }),
                  })}
                </p>
                <p className="mt-1.5 text-xs font-medium text-sail-300">{foreignLine}</p>
              </div>
            </div>
          )}

          {sample && (
            <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/10 p-4 sm:flex-row sm:items-center">
              <div className="flex-1">
                <p className="text-sm font-semibold text-amber-300">{t('trimAnalyzer.sampleBadge')}</p>
                <p className="mt-1 text-xs leading-relaxed text-sail-500">{t('trimAnalyzer.sampleNotice')}</p>
              </div>
              <button
                onClick={onOpenApiKey}
                className="shrink-0 rounded-xl border border-amber-400/40 bg-amber-400/20 px-4 py-2 text-sm font-semibold text-amber-200 transition-all hover:bg-amber-400/30 active:scale-[0.98]"
              >
                {t('trimAnalyzer.sampleCta')}
              </button>
            </div>
          )}

          {plan && (
            <div className="mb-5 rounded-2xl border border-ocean-700/30 bg-ocean-950/40 p-4">
              <div className="mb-3 flex items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-widest text-cyan-400">
                  {isEn ? 'Key settings' : 'Ajustes clave'}
                </span>
                <span className="text-[10px] text-sail-600">{isEn ? 'structured plan' : 'plan estructurado'}</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  { title: isEn ? 'Mainsail' : 'Mayor', items: plan.mainsail },
                  { title: isEn ? 'Headsail' : 'Foque / Genoa', items: plan.headsail },
                  { title: isEn ? 'Rigging' : 'Mástil y jarcia', items: plan.rigging },
                  { title: isEn ? 'Crew' : 'Tripulación', items: plan.crew },
                ]
                  .filter((group) => group.items.length > 0)
                  .map((group) => (
                    <div key={group.title}>
                      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-sail-600">{group.title}</p>
                      <ul className="space-y-1.5">
                        {group.items.map((entry, index) => (
                          <li key={`${group.title}-${index}`} className="text-xs leading-snug">
                            <span className="font-semibold text-sail-200">{entry.item}</span>
                            <span className="text-sail-500"> — </span>
                            <span className="text-white">{entry.setting}</span>
                            {entry.reason && <span className="block text-[11px] text-sail-600">{entry.reason}</span>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </div>
              {plan.safety.length > 0 && (
                <div className="mt-3 border-t border-ocean-800/30 pt-3">
                  <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-sail-600">{isEn ? 'Safety' : 'Seguridad'}</p>
                  <ul className="list-disc space-y-1 pl-4 text-[11px] leading-snug text-sail-500">
                    {plan.safety.map((note) => <li key={note}>{note}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div key={resultKey} className="animate-fade-in">
            <MarkdownText text={markdown} variant="panel" />
          </div>

          {warning && (
            <p className="mt-5 flex items-start gap-2 text-amber-400/90 text-xs leading-relaxed">
              <span className="shrink-0">⚠</span>
              {warning}
            </p>
          )}

          {!streaming && (
          <div className="mt-7 pt-4 border-t border-ocean-800/20 flex items-center justify-between text-xs">
            <span className="text-sail-700">
              {foreign
                ? foreign.kind === 'shared'
                  ? t('trimAnalyzer.basedOnShared')
                  : t('trimAnalyzer.basedOnOffline')
                : sample
                  ? t('trimAnalyzer.sampleBasedOn')
                  : t('trimAnalyzer.basedOn') +
                    ' · ' +
                    (mode === 'manual'
                      ? t('trimAnalyzer.manualMode')
                      : mode === 'demo'
                        ? t('trimAnalyzer.liveSim')
                        : t('trimAnalyzer.shipData'))}
            </span>
            <button
              onClick={() => runAnalysis()}
              className="text-cyan-400 hover:text-cyan-300 font-semibold transition-colors"
            >
              {t('trimAnalyzer.reanalyze')}
            </button>
          </div>
          )}
        </div>
      )}

      {status === 'idle' && !clearedForLanguage && (
        <div className="mt-6 text-center py-8 text-sail-700 text-sm">
          <span className="inline-flex items-center gap-2">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
            {t('trimAnalyzer.pressToAnalyze')}
          </span>
        </div>
      )}
    </div>
  )
}

export default TrimAnalyzer
