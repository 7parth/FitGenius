import { lazy, Suspense } from 'react'

const Topography = lazy(() => import('@/components/topography/Topography'))

export function TerrainBackdrop() {
  return (
    <div className="terrain-backdrop" aria-hidden="true">
      <Suspense fallback={null}>
        <Topography
          lightMode
          color="#D97850"
          lineCount={22}
          lineWidth={1.1}
          elevation={1}
          foreground={0.2}
          tilt={32}
          speed={0.22}
          morph={0.18}
          glow={0.35}
          depthOfField={0.3}
          fog={0.36}
          brightness={0.95}
          hoverEffect="lift"
          clickEffect="pulse"
          dpr={1}
        />
      </Suspense>
    </div>
  )
}
