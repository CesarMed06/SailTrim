import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react'

interface DeferredSectionProps {
  children: ReactNode
  minHeight?: string
}

function DeferredSection({ children, minHeight = '60vh' }: DeferredSectionProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined')

  useEffect(() => {
    const node = ref.current
    if (!node || visible) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { rootMargin: '600px 0px' },
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [visible])

  return (
    <div ref={ref} style={visible ? undefined : { minHeight }}>
      {visible && <Suspense fallback={null}>{children}</Suspense>}
    </div>
  )
}

export default DeferredSection
