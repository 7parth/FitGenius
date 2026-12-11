import { lazy, Suspense } from 'react'

const Topography = lazy(() => import('@/components/topography/Topography'))

export function TerrainBackdrop() {
  return (
    <div className="terrain-backdrop" aria-hidden="true">
      <Suspense fallback={null}>
        <Topography
          lightMode
          color="#ffba46"
          lineCount={22}
          lineWidth={1.2}
          elevation={1}
          foreground={0.2}
          tilt={32}
          speed={0.25}
          morph={0.2}
          glow={0.6}
          depthOfField={0.4}
          fog={0.35}
          brightness={1}
          hoverEffect="lift"
          clickEffect="pulse"
          dpr={1}
        />
      </Suspense>
    </div>
  )
}
