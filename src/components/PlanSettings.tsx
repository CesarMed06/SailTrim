import { useTranslation } from 'react-i18next'
import type { StructuredTrimPlan } from '../lib/trim-plan'

const GROUPS = ['mainsail', 'headsail', 'rigging', 'crew'] as const

export function PlanSettings({ plan, className = '' }: { plan: StructuredTrimPlan; className?: string }) {
  const { t } = useTranslation()
  const groups = GROUPS.map((key) => ({ key, items: plan[key] })).filter((group) => group.items.length > 0)
  if (groups.length === 0 && plan.safety.length === 0) return null
  const rootClass = `rounded-2xl border border-ocean-700/30 bg-ocean-950/40 p-4${className ? ` ${className}` : ''}`
  return (
    <div className={rootClass}>
      <div className="mb-3 flex items-center gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-widest text-cyan-400">
          {t('trimAnalyzer.keySettings')}
        </span>
        <span className="text-[10px] text-sail-600">{t('trimAnalyzer.structuredPlan')}</span>
      </div>
      {groups.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {groups.map((group) => (
            <div key={group.key}>
              <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-sail-600">
                {t(`trimAnalyzer.planGroups.${group.key}`)}
              </p>
              <ul className="space-y-1.5">
                {group.items.map((entry, index) => (
                  <li key={`${group.key}-${index}`} className="text-xs leading-snug">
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
      )}
      {plan.safety.length > 0 && (
        <div className={groups.length > 0 ? 'mt-3 border-t border-ocean-800/30 pt-3' : ''}>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-sail-600">
            {t('trimAnalyzer.planGroups.safety')}
          </p>
          <ul className="list-disc space-y-1 pl-4 text-[11px] leading-snug text-sail-500">
            {plan.safety.map((note, index) => (
              <li key={`${index}-${note}`}>{note}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
