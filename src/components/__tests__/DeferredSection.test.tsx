import { act, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import DeferredSection from '../DeferredSection'

type ObserverCallback = IntersectionObserverCallback

class FakeObserver {
  static instances: FakeObserver[] = []
  callback: ObserverCallback
  observe = vi.fn()
  disconnect = vi.fn()
  unobserve = vi.fn()

  constructor(callback: ObserverCallback) {
    this.callback = callback
    FakeObserver.instances.push(this)
  }

  fire(isIntersecting: boolean) {
    this.callback([{ isIntersecting } as IntersectionObserverEntry], this as unknown as IntersectionObserver)
  }
}

describe('DeferredSection', () => {
  afterEach(() => {
    FakeObserver.instances = []
    vi.unstubAllGlobals()
  })

  it('renders its children at once when the browser has no IntersectionObserver', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    render(
      <DeferredSection>
        <p>Plan guardado</p>
      </DeferredSection>,
    )
    expect(screen.getByText('Plan guardado')).toBeInTheDocument()
  })

  it('waits until the section comes close to the viewport', () => {
    vi.stubGlobal('IntersectionObserver', FakeObserver)
    const { container } = render(
      <DeferredSection minHeight="70vh">
        <p>Plan guardado</p>
      </DeferredSection>,
    )

    expect(screen.queryByText('Plan guardado')).toBeNull()
    expect(container.firstElementChild).toHaveStyle({ minHeight: '70vh' })

    const observer = FakeObserver.instances[0]!

    act(() => {
      observer.fire(false)
    })
    expect(screen.queryByText('Plan guardado')).toBeNull()

    act(() => {
      observer.fire(true)
    })
    expect(screen.getByText('Plan guardado')).toBeInTheDocument()
    expect(observer.disconnect).toHaveBeenCalled()
  })
})
