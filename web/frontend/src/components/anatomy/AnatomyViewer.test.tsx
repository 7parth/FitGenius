// @vitest-environment jsdom
import { StrictMode } from 'react'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import AnatomyViewer from './AnatomyViewer'
import { mountAtlas } from './scene'

vi.mock('./scene', () => ({ mountAtlas: vi.fn() }))
afterEach(cleanup)

it('allocates a fresh canvas after Strict Mode cleanup and after Retry', () => {
  const canvases: HTMLCanvasElement[] = []
  vi.mocked(mountAtlas).mockImplementation((canvas, events) => {
    canvases.push(canvas)
    events.fail()
    return { rotate: vi.fn(), orient: vi.fn(), select: vi.fn(), exercise: vi.fn(), dispose: vi.fn() }
  })
  render(<StrictMode><AnatomyViewer view="front" revision={0} exercise="" choices={[]} onExercise={vi.fn()} /></StrictMode>)
  expect(canvases).toHaveLength(2)
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
  expect(new Set(canvases).size).toBe(3)
  expect(canvases.map(canvas => canvas.isConnected)).toEqual([false, false, true])
})
