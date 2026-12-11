// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import Topography from '../../topography/Topography'

afterEach(() => {
  cleanup()
})

describe('Topography', () => {
  it('renders container and aria-hidden canvas with custom props when WebGL2 is unavailable', () => {
    const { container } = render(
      <Topography
        color="#54e3d0"
        lineCount={22}
        foreground={0.2}
        direction="forward"
        markers="plus"
        className="custom-terrain"
        style={{ height: '320px' }}
      />,
    )

    const root = container.querySelector('.topography-container') as HTMLDivElement | null
    const canvas = container.querySelector('canvas.topography-canvas')

    expect(root).not.toBeNull()
    expect(root?.classList.contains('custom-terrain')).toBe(true)
    expect(root?.style.height).toBe('320px')
    expect(canvas).not.toBeNull()
    expect(canvas?.getAttribute('aria-hidden')).toBe('true')
  })
})
