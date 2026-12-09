// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import VoicePill from '../VoicePill'

beforeAll(() => {
  if (typeof window.PointerEvent === 'undefined') {
    class JsdomPointerEvent extends MouseEvent {
      readonly pointerId: number
      readonly isPrimary: boolean
      constructor(type: string, params: PointerEventInit = {}) {
        super(type, { bubbles: true, cancelable: true, ...params })
        this.pointerId = params.pointerId ?? 1
        this.isPrimary = params.isPrimary ?? true
      }
    }
    ;(window as unknown as { PointerEvent: typeof PointerEvent }).PointerEvent =
      JsdomPointerEvent as unknown as typeof PointerEvent
  }
})

afterEach(() => {
  cleanup()
})

describe('VoicePill', () => {
  it('renders idle state with aria-pressed="false", clock, waveform, cancel hint, and mic icon', () => {
    render(<VoicePill />)

    const pill = screen.getByRole('button', { name: 'Dictate' })
    expect(pill.getAttribute('aria-pressed')).toBe('false')
    expect(pill.getAttribute('data-state')).toBe('idle')
    expect(pill.querySelector('.voice-pill__time')?.textContent).toBe('0:00')
    expect(pill.querySelector('.voice-pill__wave')).not.toBeNull()
    expect(pill.querySelector('.voice-pill__cancel')).not.toBeNull()
    expect(pill.querySelector('svg')).not.toBeNull()
  })

  it('toggles listening in auto mode on quick tap and emits onStart / onStop', () => {
    const onStart = vi.fn()
    const onStop = vi.fn()
    render(<VoicePill mode="auto" holdAfter={300} onStart={onStart} onStop={onStop} />)

    const pill = screen.getByRole('button', { name: 'Dictate' })

    fireEvent.pointerDown(pill, { pointerId: 1, button: 0, clientX: 200 })
    expect(pill.getAttribute('aria-pressed')).toBe('true')
    expect(pill.getAttribute('data-state')).toBe('listening')
    expect(onStart).toHaveBeenCalledWith({ source: 'simulated' })

    fireEvent.pointerUp(pill, { pointerId: 1 })
    expect(pill.getAttribute('aria-pressed')).toBe('true')
    expect(onStop).not.toHaveBeenCalled()

    fireEvent.pointerDown(pill, { pointerId: 2, button: 0, clientX: 200 })
    fireEvent.pointerUp(pill, { pointerId: 2 })
    expect(pill.getAttribute('aria-pressed')).toBe('false')
    expect(pill.getAttribute('data-state')).toBe('idle')
    expect(onStop).toHaveBeenCalledWith(expect.objectContaining({ reason: 'tap' }))
  })

  it('cancels with reason="cancel" when dragged left past cancelDistance', () => {
    const onStart = vi.fn()
    const onStop = vi.fn()
    render(<VoicePill slideToCancel cancelDistance={60} onStart={onStart} onStop={onStop} />)

    const pill = screen.getByRole('button', { name: 'Dictate' })
    fireEvent.pointerDown(pill, { pointerId: 1, button: 0, clientX: 180 })
    expect(pill.getAttribute('data-state')).toBe('listening')

    fireEvent.pointerMove(pill, { pointerId: 1, clientX: 110 })
    expect(onStop).toHaveBeenCalledWith(expect.objectContaining({ reason: 'cancel' }))
    expect(pill.getAttribute('data-state')).toBe('idle')
    expect(pill.getAttribute('aria-pressed')).toBe('false')
  })

  it('supports hold mode release and Escape / disabled / external listening sync', () => {
    const onStop = vi.fn()
    const { rerender } = render(<VoicePill mode="hold" listening={false} onStop={onStop} />)

    const pill = screen.getByRole('button', { name: 'Dictate' })
    fireEvent.pointerDown(pill, { pointerId: 1, button: 0, clientX: 100 })
    expect(pill.getAttribute('data-state')).toBe('listening')

    fireEvent.pointerUp(pill, { pointerId: 1 })
    expect(onStop).toHaveBeenCalledWith(expect.objectContaining({ reason: 'release' }))

    fireEvent.keyDown(pill, { key: 'Enter' })
    expect(pill.getAttribute('data-state')).toBe('listening')
    fireEvent.keyDown(pill, { key: 'Escape' })
    expect(onStop).toHaveBeenCalledWith(expect.objectContaining({ reason: 'escape' }))

    rerender(<VoicePill mode="hold" listening={true} onStop={onStop} />)
    expect(pill.getAttribute('data-state')).toBe('listening')
    rerender(<VoicePill mode="hold" listening={false} onStop={onStop} />)
    expect(onStop).toHaveBeenCalledWith(expect.objectContaining({ reason: 'external' }))
    expect(pill.getAttribute('data-state')).toBe('idle')
  })

  it('aborts opening when onStart returns false and stops when disabled becomes true', () => {
    const onStartReject = vi.fn(() => false)
    const onStop = vi.fn()
    const { rerender } = render(<VoicePill onStart={onStartReject} onStop={onStop} />)

    const pill = screen.getByRole('button', { name: 'Dictate' })
    fireEvent.pointerDown(pill, { pointerId: 1, button: 0, clientX: 100 })
    expect(onStartReject).toHaveBeenCalledTimes(1)
    expect(pill.getAttribute('data-state')).toBe('idle')
    expect(pill.getAttribute('aria-pressed')).toBe('false')
    expect(onStop).not.toHaveBeenCalled()

    rerender(<VoicePill listening={true} disabled={false} onStop={onStop} />)
    expect(pill.getAttribute('data-state')).toBe('listening')

    rerender(<VoicePill listening={true} disabled={true} onStop={onStop} />)
    expect(pill.getAttribute('data-state')).toBe('idle')
    expect(onStop).toHaveBeenCalledWith(expect.objectContaining({ reason: 'disabled' }))
  })
})
