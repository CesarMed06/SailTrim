import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import BeaufortPicker from '../BeaufortPicker'

describe('BeaufortPicker', () => {
  it('renders as a slider with the current force', () => {
    render(<BeaufortPicker value={3} onChange={() => {}} />)
    const slider = screen.getByRole('slider')
    expect(slider).toHaveAttribute('aria-valuenow', '3')
    expect(slider).toHaveAttribute('aria-valuemin', '0')
    expect(slider).toHaveAttribute('aria-valuemax', '12')
  })

  it('raises the force with ArrowRight', () => {
    const onChange = vi.fn()
    render(<BeaufortPicker value={3} onChange={onChange} />)
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
    expect(onChange).toHaveBeenCalledWith(4)
  })

  it('lowers the force with ArrowLeft', () => {
    const onChange = vi.fn()
    render(<BeaufortPicker value={3} onChange={onChange} />)
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowLeft' })
    expect(onChange).toHaveBeenCalledWith(2)
  })

  it('deepens the track colour as the force rises', () => {
    const { container, rerender } = render(<BeaufortPicker value={0} onChange={() => {}} />)
    const fill = () => container.querySelector('[data-force-fill]') as HTMLElement
    const calm = fill().style.background

    rerender(<BeaufortPicker value={12} onChange={() => {}} />)
    expect(fill().style.background).not.toBe(calm)
  })

  it('keeps the force between 0 and 12', () => {
    const onChange = vi.fn()
    render(<BeaufortPicker value={12} onChange={onChange} />)
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'ArrowRight' })
    expect(onChange).toHaveBeenCalledWith(12)
  })
})
