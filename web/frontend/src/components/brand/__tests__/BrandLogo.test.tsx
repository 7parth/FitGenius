// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BrandLogo, BrandMark } from '../BrandLogo'
import TopographyPattern from '../TopographyPattern'

describe('BrandLogo & BrandMark', () => {
  it('renders crisp vector emblem for light, dark, monochrome, and tile themes', () => {
    const { container, rerender } = render(<BrandMark theme="light" title="FitGenius Emblem" />)
    expect(screen.getByRole('img', { name: 'FitGenius Emblem' })).toBeTruthy()
    expect(container.querySelector('path[fill="#D97850"]')).not.toBeNull()

    rerender(<BrandMark theme="dark" title="FitGenius Dark" />)
    expect(container.querySelector('circle[fill="#F8F6F0"]')).not.toBeNull()

    rerender(<BrandMark theme="monochrome" title="FitGenius Mono" />)
    expect(container.querySelector('path[fill="#171717"]')).not.toBeNull()

    rerender(<BrandMark theme="tile" title="FitGenius Tile" />)
    expect(container.querySelector('rect[fill="#191919"]')).not.toBeNull()
  })

  it('renders full lockup with accessible wordmark, optional tagline, and pill variant', () => {
    const { container, rerender } = render(<BrandLogo showTagline />)
    expect(screen.getByText('FitGenius')).toBeTruthy()
    expect(screen.getByText('Train')).toBeTruthy()
    expect(screen.getByText('Track')).toBeTruthy()
    expect(screen.getByText('Transform')).toBeTruthy()

    rerender(<BrandLogo variant="pill" size="md" />)
    expect(container.querySelector('.bg-\\[\\#191919\\]')).not.toBeNull()

    rerender(<BrandLogo variant="emblem" size="lg" />)
    expect(screen.getByRole('img', { name: 'FitGenius' })).toBeTruthy()
  })

  it('renders TopographyPattern declaratively as decorative contour artwork', () => {
    const { container } = render(<TopographyPattern tone="copper" opacity={0.14} />)
    const svg = container.querySelector('svg[aria-hidden="true"]')
    expect(svg).not.toBeNull()
    expect(svg?.getAttribute('style')).toContain('0.14')
  })
})
