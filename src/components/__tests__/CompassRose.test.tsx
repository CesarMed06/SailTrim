import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import CompassRose from '../CompassRose'
import type { WindAngle, WindSide } from '../../types'

const noop = () => {}

function renderCompass(
  side: WindSide = 'starboard',
  onChange = noop,
  onSideChange = noop,
  angle: WindAngle = 45,
) {
  return render(
    <CompassRose angle={angle} side={side} onChange={onChange} onSideChange={onSideChange} />,
  )
}

describe('CompassRose', () => {
  it('renders as a slider with the current angle', () => {
    renderCompass()
    const slider = screen.getByRole('slider')
    expect(slider).toHaveAttribute('aria-valuenow', '45')
    expect(slider).toHaveAttribute('aria-valuemin', '0')
    expect(slider).toHaveAttribute('aria-valuemax', '180')
  })

  it('increases the angle with ArrowRight', () => {
    const onChange = vi.fn()
    renderCompass('starboard', onChange)
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
    expect(onChange).toHaveBeenCalledWith(60)
  })

  it('decreases the angle with ArrowLeft', () => {
    const onChange = vi.fn()
    renderCompass('starboard', onChange)
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowLeft' })
    expect(onChange).toHaveBeenCalledWith(30)
  })

  it('supports ArrowUp and ArrowDown', () => {
    const onChange = vi.fn()
    renderCompass('starboard', onChange, noop, 90)
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowUp' })
    expect(onChange).toHaveBeenCalledWith(105)
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowDown' })
    expect(onChange).toHaveBeenCalledWith(75)
  })

  it('jumps to the extremes with Home and End', () => {
    const onChange = vi.fn()
    renderCompass('starboard', onChange)
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'Home' })
    expect(onChange).toHaveBeenCalledWith(0)
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'End' })
    expect(onChange).toHaveBeenCalledWith(180)
  })

  it('clamps the angle between 0 and 180', () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <CompassRose angle={0} side="starboard" onChange={onChange} onSideChange={noop} />,
    )
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowLeft' })
    expect(onChange).toHaveBeenCalledWith(0)

    rerender(<CompassRose angle={180} side="starboard" onChange={onChange} onSideChange={noop} />)
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
    expect(onChange).toHaveBeenCalledWith(180)
  })

  it('draws a single wind arrow', () => {
    const { container } = renderCompass()
    expect(container.querySelectorAll('[data-wind-arrow]')).toHaveLength(1)
  })

  it('paints the arrow green on starboard and red on port', () => {
    const { container, rerender } = renderCompass('starboard')
    const arrowOf = () =>
      container.querySelector('[data-wind-arrow] polygon')?.getAttribute('fill')
    expect(arrowOf()).toBe('#34d399')

    rerender(<CompassRose angle={45} side="port" onChange={noop} onSideChange={noop} />)
    expect(arrowOf()).toBe('#f87171')
  })

  it('switches side from the chips', () => {
    const onSideChange = vi.fn()
    renderCompass('starboard', noop, onSideChange)
    expect(screen.getByRole('button', { name: 'Estribor' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Babor' })).toHaveAttribute('aria-pressed', 'false')

    fireEvent.click(screen.getByRole('button', { name: 'Babor' }))
    expect(onSideChange).toHaveBeenCalledWith('port')
  })

  it('announces the side together with the angle', () => {
    renderCompass('port')
    expect(screen.getByRole('slider')).toHaveAttribute('aria-valuetext', 'Ceñida abierta · Babor')
  })
})
