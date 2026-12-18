import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLogbook } from '../context/logbook-context'
import { logbookToJson, logbookToMarkdown, logbookToText, type LogbookLabels } from '../lib/logbook'
import { MarkdownText } from './MarkdownText'
import { PlanSettings } from './PlanSettings'
import { splitTrimPlan } from '../lib/trim-plan'

function fileStamp(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function downloadFile(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

export default function Logbook() {
  const { entries, setNote, removeEntry, clearAll } = useLogbook()
  const [openId, setOpenId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const { t, i18n } = useTranslation()

  const sorted = useMemo(() => [...entries].sort((a, b) => b.createdAt - a.createdAt), [entries])

  const locale = i18n.language === 'en' ? 'en-GB' : 'es-ES'

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(logbookToText(sorted, locale))
    } catch {
    }
  }

  const labels: LogbookLabels = {
    title: t('logbook.title'),
    exported: (date) => t('logbook.exportedOn', { date }),
    boat: t('dashboard.barco'),
    angle: t('dashboard.angulo'),
    wind: t('dashboard.viento'),
    sea: t('dashboard.mar'),
    level: t('dashboard.nivel'),
    mode: t('logbook.mode'),
    summary: t('logbook.summary'),
    notes: t('logbook.note'),
    boatType: (boatType) => t(`boatTypes.${boatType}`),
    experience: (level) => t(`experience.${level}`),
    windAngle: (windAngle) => t(`windAngles.${windAngle}.short`),
    modeLabel: (mode) => t(`logbook.modes.${mode}`),
    seaState: (seaState) => t(`douglas.${seaState}.label`),
    planGroups: {
      mainsail: t('trimAnalyzer.planGroups.mainsail'),
      headsail: t('trimAnalyzer.planGroups.headsail'),
      rigging: t('trimAnalyzer.planGroups.rigging'),
      crew: t('trimAnalyzer.planGroups.crew'),
      safety: t('trimAnalyzer.planGroups.safety'),
    },
  }

  const exportMarkdown = () => {
    downloadFile(
      `sailtrim-logbook-${fileStamp()}.md`,
      logbookToMarkdown(sorted, locale, labels),
      'text/markdown;charset=utf-8',
    )
  }

  const exportJson = () => {
    downloadFile(
      `sailtrim-logbook-${fileStamp()}.json`,
      logbookToJson(sorted),
      'application/json;charset=utf-8',
    )
  }

  return (
    <section id="logbook" className="relative py-24 px-4">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-12">
          <span className="text-wind-400 text-sm font-semibold tracking-widest uppercase">
            {t('logbook.eyebrow')}
          </span>
          <h2 className="font-display text-4xl md:text-5xl font-bold text-white mt-4 mb-4">
            {t('logbook.title')}
          </h2>
          <p className="text-sail-600 text-lg max-w-lg mx-auto">{t('logbook.subtitle')}</p>
        </div>

        {sorted.length === 0 ? (
          <div className="bg-ocean-900/30 border border-ocean-800/30 rounded-3xl px-6 py-16 text-center">
            <span className="text-4xl block mb-4">⚓</span>
            <p className="text-sail-300 font-semibold">{t('logbook.empty')}</p>
            <p className="mt-2 text-sm text-sail-600 max-w-sm mx-auto">{t('logbook.emptyHint')}</p>
          </div>
        ) : (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium uppercase tracking-wider text-sail-600">
                {t('logbook.count', { count: sorted.length })}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={copyAll}
                  className="rounded-xl border border-ocean-700/40 px-3 py-1.5 text-xs font-medium text-sail-500 transition-colors hover:border-ocean-600/60 hover:text-sail-300"
                >
                  {t('logbook.copyAll')}
                </button>
                <button
                  type="button"
                  onClick={exportMarkdown}
                  className="rounded-xl border border-ocean-700/40 px-3 py-1.5 text-xs font-medium text-sail-500 transition-colors hover:border-ocean-600/60 hover:text-sail-300"
                >
                  {t('logbook.exportMarkdown')}
                </button>
                <button
                  type="button"
                  onClick={exportJson}
                  className="rounded-xl border border-ocean-700/40 px-3 py-1.5 text-xs font-medium text-sail-500 transition-colors hover:border-ocean-600/60 hover:text-sail-300"
                >
                  {t('logbook.exportJson')}
                </button>
                {confirmClear ? (
                  <span className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        clearAll()
                        setConfirmClear(false)
                      }}
                      className="rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-300 transition-colors hover:bg-red-500/25"
                    >
                      {t('logbook.confirmClear')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="rounded-xl px-2 py-1.5 text-xs text-sail-600 transition-colors hover:text-sail-300"
                    >
                      {t('logbook.cancel')}
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="rounded-xl border border-ocean-700/40 px-3 py-1.5 text-xs font-medium text-sail-500 transition-colors hover:border-red-500/40 hover:text-red-300"
                  >
                    {t('logbook.clearAll')}
                  </button>
                )}
              </div>
            </div>

            <ul className="space-y-3">
              {sorted.map((entry) => {
                const open = openId === entry.id
                const savedPlan = open ? splitTrimPlan(entry.plan) : null
                const seaText =
                  entry.seaState === undefined ? null : t(`douglas.${entry.seaState}.label`)
                const details = [
                  t(`boatTypes.${entry.boatType}`),
                  `${entry.windAngle}° ${t(`windAngles.${entry.windAngle}.short`)}`,
                  `F${entry.windForce}`,
                  seaText,
                  t(`experience.${entry.experience}`),
                ].filter(Boolean)

                return (
                  <li
                    key={entry.id}
                    className="bg-ocean-900/30 border border-ocean-800/30 rounded-2xl p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs text-sail-700">
                          {new Date(entry.createdAt).toLocaleString(locale, {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-sail-200">
                          {details.join(' · ')}
                        </p>
                        {entry.summary && (
                          <p className="mt-2 text-sm leading-relaxed text-sail-500">
                            {entry.summary}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 rounded-full border border-ocean-700/40 px-2 py-0.5 text-[10px] uppercase tracking-wider text-sail-600">
                        {t(`logbook.modes.${entry.mode}`)}
                      </span>
                    </div>

                    <label className="mt-4 block">
                      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-sail-600">
                        {t('logbook.note')}
                      </span>
                      <textarea
                        value={entry.note}
                        onChange={(event) => setNote(entry.id, event.target.value)}
                        placeholder={t('logbook.notePlaceholder')}
                        rows={2}
                        className="w-full resize-y rounded-xl border border-ocean-700/40 bg-ocean-950/60 px-3 py-2 text-sm text-sail-200 placeholder:text-sail-700 focus:border-cyan-500/40 focus:outline-none"
                      />
                    </label>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setOpenId(open ? null : entry.id)}
                        aria-expanded={open}
                        className="text-xs font-semibold text-cyan-400 transition-colors hover:text-cyan-300"
                      >
                        {open ? t('logbook.hidePlan') : t('logbook.viewPlan')}
                      </button>
                      {confirmId === entry.id ? (
                        <span className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              removeEntry(entry.id)
                              setConfirmId(null)
                            }}
                            className="rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-1.5 text-xs font-semibold text-red-300 transition-colors hover:bg-red-500/25"
                          >
                            {t('logbook.confirmDelete')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmId(null)}
                            className="rounded-xl px-2 py-1.5 text-xs text-sail-600 transition-colors hover:text-sail-300"
                          >
                            {t('logbook.cancel')}
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmId(entry.id)}
                          className="text-xs font-medium text-sail-600 transition-colors hover:text-red-300"
                        >
                          {t('logbook.delete')}
                        </button>
                      )}
                    </div>

                    {open && savedPlan && (
                      <div className="mt-4 rounded-xl border border-ocean-800/40 bg-ocean-950/60 p-4">
                        {savedPlan.plan && <PlanSettings plan={savedPlan.plan} className="mb-4" />}
                        <MarkdownText text={savedPlan.markdown} variant="panel" />
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  )
}
