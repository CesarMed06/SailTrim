import { useTranslation } from 'react-i18next'
import { useStorageFailure } from '../hooks/useStorageFailure'

export default function StorageWarningBanner() {
  const { t } = useTranslation()
  const failed = useStorageFailure()

  if (!failed) return null

  return (
    <div
      role="alert"
      className="fixed bottom-0 left-0 right-0 z-40 bg-amber-900/95 border-t border-amber-700/60 px-4 py-2.5 text-center backdrop-blur-sm"
    >
      <span className="text-amber-100 text-sm font-medium">⚠️ {t('storage.warning')}</span>
    </div>
  )
}
