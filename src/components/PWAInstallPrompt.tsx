import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useFocusTrap } from '../hooks/useFocusTrap'
import { safeGetItem, safeSetItem } from '../lib/storage'

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[]
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

const DISMISSED_KEY = 'sailtrim_pwa_dismissed'

export default function PWAInstallPrompt() {
  const { t } = useTranslation()
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [showPrompt, setShowPrompt] = useState(false)
  const [dismissed, setDismissed] = useState(false)
  const [isIOS, setIsIOS] = useState(false)
  const [showIOSHelp, setShowIOSHelp] = useState(false)
  const dialogRef = useFocusTrap<HTMLDivElement>(showIOSHelp)

  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches) return
    if (safeGetItem(DISMISSED_KEY) === 'true') return

    setIsIOS(/iphone|ipad|ipod/.test(navigator.userAgent.toLowerCase()))

    const handler = (e: Event) => {
      e.preventDefault()
      setInstallEvent(e as BeforeInstallPromptEvent)
    }

    window.addEventListener('beforeinstallprompt', handler)

    const timer = setTimeout(() => setShowPrompt(true), 30000)

    return () => {
      window.removeEventListener('beforeinstallprompt', handler)
      clearTimeout(timer)
    }
  }, [])

  useEffect(() => {
    if (!showIOSHelp) return
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowIOSHelp(false)
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [showIOSHelp])

  const handleInstall = async () => {
    if (!installEvent) return
    await installEvent.prompt()
    const result = await installEvent.userChoice
    if (result.outcome === 'accepted') setDismissed(true)
  }

  const handleDismiss = () => {
    setDismissed(true)
    safeSetItem(DISMISSED_KEY, 'true')
  }

  if (!showPrompt || dismissed || (!installEvent && !isIOS)) return null

  return (
    <>
      <div className="fixed bottom-20 right-4 z-40 animate-fade-in-up">
        <div className="bg-ocean-800/95 backdrop-blur-md border border-cyan-500/30 rounded-2xl shadow-2xl shadow-cyan-500/10 p-4 max-w-[280px]">
          <div className="flex items-start gap-3">
            <span className="text-2xl mt-0.5">📲</span>
            <div className="flex-1 min-w-0">
              <p className="text-white text-sm font-semibold leading-snug">
                {isIOS ? t('pwa.installPromptIos') : t('pwa.installPrompt')}
              </p>
              <p className="text-ocean-200 text-xs mt-1 leading-snug">
                {isIOS ? t('pwa.installSubtitleIos') : t('pwa.installSubtitle')}
              </p>
            </div>
            <button
              onClick={handleDismiss}
              className="text-ocean-300 hover:text-white transition-colors shrink-0"
              aria-label={t('pwa.dismiss')}
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 3l10 10M13 3L3 13" />
              </svg>
            </button>
          </div>

          <div className="flex gap-2 mt-3">
            <button
              onClick={isIOS ? () => setShowIOSHelp(true) : handleInstall}
              className="flex-1 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium py-2 px-3 rounded-xl transition-colors"
            >
              {isIOS ? t('pwa.showSteps') : t('pwa.install')}
            </button>
          </div>
        </div>
      </div>

      {showIOSHelp && (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={t('pwa.iosHelpTitle')}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
        >
          <div className="bg-ocean-800 border border-ocean-600/50 rounded-2xl p-6 max-w-sm w-full shadow-2xl">
            <h3 className="text-white font-semibold text-lg mb-3">{t('pwa.iosHelpTitle')}</h3>
            <ol className="text-ocean-200 text-sm space-y-2.5 list-decimal list-inside leading-relaxed">
              <li>{t('pwa.iosStep1')}</li>
              <li>{t('pwa.iosStep2')}</li>
              <li>{t('pwa.iosStep3')}</li>
            </ol>
            <button
              onClick={() => setShowIOSHelp(false)}
              className="w-full mt-4 bg-cyan-600 hover:bg-cyan-500 text-white text-sm font-medium py-2.5 rounded-xl transition-colors"
            >
              {t('chat.ok')}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
