import { lazy, Suspense, useEffect, useRef, useState } from 'react'

const Topography = lazy(() => import('@/components/topography/Topography'))

export function TerrainBackdrop() {
  const host = useRef<HTMLDivElement>(null)
  const [nearby, setNearby] = useState(false)
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setNearby(entry.isIntersecting), {
      rootMargin: '200px',
    })
    observer.observe(host.current!)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={host} className="terrain-backdrop" aria-hidden="true">
      {nearby && <Suspense fallback={null}>
        <Topography color="#54e3d0" lineCount={18} lineWidth={1.2} elevation={0.85}
          tilt={32} speed={0.13} morph={0.1} glow={0.18} fog={0.4} depthOfField={0}
          hoverEffect="lift" clickEffect="pulse" dpr={1} />
      </Suspense>}
    </div>
  )
}
