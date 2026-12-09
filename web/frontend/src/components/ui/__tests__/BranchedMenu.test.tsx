// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import BranchedMenu, { type BranchedMenuItem } from '../BranchedMenu'

afterEach(() => {
  cleanup()
})

describe('BranchedMenu', () => {
  it('renders default Hugeicons items and marks defaultActive with aria-current="true"', () => {
    render(<BranchedMenu defaultOpen={[0]} defaultActive="quick" />)

    const gettingStartedHeader = screen.getByRole('button', { name: 'Getting started' })
    const componentsHeader = screen.getByRole('button', { name: 'Components' })
    const quickStartButton = screen.getByRole('button', { name: 'Quick start' })
    const installButton = screen.getByRole('button', { name: 'Installation' })

    expect(gettingStartedHeader.getAttribute('aria-expanded')).toBe('true')
    expect(componentsHeader.getAttribute('aria-expanded')).toBe('false')
    expect(quickStartButton.getAttribute('aria-current')).toBe('true')
    expect(quickStartButton.getAttribute('data-active')).toBe('')
    expect(installButton.getAttribute('aria-current')).toBeNull()
    expect(quickStartButton.querySelector('svg')).not.toBeNull()
  })

  it('toggles section headers via aria-expanded and invokes onToggle', () => {
    const onToggle = vi.fn()
    render(<BranchedMenu defaultOpen={[0]} onToggle={onToggle} />)

    const componentsHeader = screen.getByRole('button', { name: 'Components' })
    expect(componentsHeader.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(componentsHeader)
    expect(componentsHeader.getAttribute('aria-expanded')).toBe('true')
    expect(onToggle).toHaveBeenCalledWith(1, true)

    fireEvent.click(componentsHeader)
    expect(componentsHeader.getAttribute('aria-expanded')).toBe('false')
    expect(onToggle).toHaveBeenCalledWith(1, false)
  })

  it('fires onSelect with (value, item) and moves aria-current when a child item is clicked', () => {
    const onSelect = vi.fn()
    render(<BranchedMenu defaultOpen={[0, 1]} defaultActive="install" onSelect={onSelect} />)

    const installButton = screen.getByRole('button', { name: 'Installation' })
    const overlaysButton = screen.getByRole('button', { name: 'Overlays' })

    expect(installButton.getAttribute('aria-current')).toBe('true')
    expect(overlaysButton.getAttribute('aria-current')).toBeNull()

    fireEvent.click(overlaysButton)

    expect(onSelect).toHaveBeenCalledTimes(1)
    expect(onSelect.mock.calls[0][0]).toBe('overlays')
    expect(onSelect.mock.calls[0][1]).toMatchObject({ value: 'overlays', label: 'Overlays' })
    expect(overlaysButton.getAttribute('aria-current')).toBe('true')
    expect(installButton.getAttribute('aria-current')).toBeNull()
  })

  it('syncs controlled activeValue and auto-expands its folded parent section', () => {
    const items: BranchedMenuItem[] = [
      {
        label: 'Workspace',
        children: [
          { value: '/dashboard', label: 'Dashboard' },
          { value: '/workouts', label: 'Workouts' },
        ],
      },
      {
        label: 'Training',
        children: [
          { value: '/exercises', label: 'Exercises' },
          { value: '/coach', label: 'AI Coach' },
        ],
      },
    ]

    const { rerender } = render(<BranchedMenu items={items} defaultOpen={[0]} activeValue="/dashboard" />)

    const trainingHeader = screen.getByRole('button', { name: 'Training' })
    expect(trainingHeader.getAttribute('aria-expanded')).toBe('false')
    expect(screen.getByRole('button', { name: 'Dashboard' }).getAttribute('aria-current')).toBe('true')

    rerender(<BranchedMenu items={items} defaultOpen={[0]} activeValue="/coach" />)

    expect(trainingHeader.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('button', { name: 'AI Coach' }).getAttribute('aria-current')).toBe('true')
    expect(screen.getByRole('button', { name: 'Dashboard' }).getAttribute('aria-current')).toBeNull()
  })
})
