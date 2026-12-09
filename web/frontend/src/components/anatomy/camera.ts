import { PerspectiveCamera, Vector3 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
export type BodyView = 'front' | 'side' | 'back'
export function anatomyCamera(canvas: HTMLCanvasElement) {
  const camera = new PerspectiveCamera(32, 1, 0.02, 20)
  const orbit = new OrbitControls(camera, canvas)
  orbit.enablePan = true
  orbit.minDistance = 0.35
  orbit.maxDistance = 6
  const center = new Vector3(0, 0.83, 0)
  orbit.target.copy(center)
  const startTarget = new Vector3()
  const destination = new Vector3()
  let startAngle = 0,
    turn = 0,
    progress = 1,
    startRadius = 3,
    startPolar = Math.PI / 2
  const distance = () => Math.max(3.25, 1.5 / camera.aspect)
  function go(view: BodyView, instant = false) {
    startTarget.copy(orbit.target)
    startAngle = orbit.getAzimuthalAngle()
    startPolar = orbit.getPolarAngle()
    startRadius = orbit.getDistance()
    const delta = { front: 0, side: Math.PI / 2, back: Math.PI }[view] - startAngle
    turn = Math.atan2(Math.sin(delta), Math.cos(delta))
    progress = 0
    if (instant || matchMedia('(prefers-reduced-motion: reduce)').matches) tick(1)
  }
  function tick(dt: number) {
    if (progress >= 1) return false
    progress = Math.min(1, progress + dt * 2.5)
    const t = progress * progress * (3 - 2 * progress)
    destination.setFromSphericalCoords(
      startRadius + (distance() - startRadius) * t,
      startPolar + (Math.PI / 2 - startPolar) * t,
      startAngle + turn * t,
    )
    orbit.target.lerpVectors(startTarget, center, t)
    camera.position.copy(orbit.target).add(destination)
    orbit.update()
    return true
  }
  orbit.addEventListener('start', () => {
    progress = 1
  })
  function rotateBy(angle: number) {
    progress = 1
    destination.copy(camera.position).sub(orbit.target).applyAxisAngle(camera.up, angle)
    camera.position.copy(orbit.target).add(destination)
    orbit.update()
  }
  return { camera, orbit, go, tick, center, rotateBy }
}
