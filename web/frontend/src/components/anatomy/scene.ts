import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { anatomyCamera, type BodyView } from './camera'
import { roleFor, type Muscle } from './muscles'

type Part = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
interface Events {
  ready: (muscles: Muscle[]) => void
  fail: () => void
  hover: (muscle?: Muscle) => void
  pick: (muscle?: Muscle) => void
}

function fiberTexture() {
  // A periodic longitudinal grain follows the cylindrical coordinates of each muscle.
  const size = 128,
    pixels = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const angle = (x / size) * Math.PI * 2
      const grain = Math.sin(41 * angle + 0.9 * Math.sin((y / size) * 2 * Math.PI + 4 * angle))
      const i = (y * size + x) * 4
      pixels.fill(228 + Math.round(20 * grain), i, i + 3)
      pixels[i + 3] = 255
    }
  const texture = new T.DataTexture(pixels, size, size)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

export function mountAtlas(canvas: HTMLCanvasElement, events: Events) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
  })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75))
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  const scene = new T.Scene()
  const rig = anatomyCamera(canvas)
  const key = new T.DirectionalLight(0xffdfce, 2.6)
  key.position.set(1.6, 3, 2.5)
  key.target.position.set(0, 0.85, 0)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -1.2, right: 1.2, top: 1.2, bottom: -1.2, near: 0.1, far: 7 })
  key.shadow.normalBias = 0.0035
  key.shadow.bias = -0.00025
  const rim = new T.DirectionalLight(0xd3e6ff, 1.7)
  rim.position.set(-2, 2, -2)
  scene.add(key, key.target, rim, new T.HemisphereLight(0xffefdf, 0x9895a0, 1.35))
  const parts: Part[] = []
  const materials = new Set<T.Material>()
  const fibers = fiberTexture()
  const controller = new AbortController()
  const ray = new T.Raycaster(),
    pointer = new T.Vector2()
  const cyan = new T.Color('#D97850'),
    blue = new T.Color('#2F4858')
  const target = new T.Color()
  let frame = 0,
    prev = 0,
    closed = false,
    ready = false,
    view: BodyView = 'front'
  let hover = '',
    selected = '',
    isolated = false,
    exercise = ''
  const colors = new Map<Part, T.Color>()
  function draw(now: number) {
    frame = 0
    if (closed) return
    const dt = Math.min(0.05, (now - prev) / 1000)
    prev = now
    let moving = rig.tick(dt)
    const blend = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1 - Math.exp(-dt * 20)
    for (const mesh of parts) {
      const data = mesh.userData
      const active = !!data.muscleId && (data.muscleId === hover || data.muscleId === selected)
      const role = data.targetRole
      target.copy(colors.get(mesh)!)
      if (active) target.copy(cyan)
      else if (role === 'Primary target') target.lerp(cyan, 0.82)
      else if (role === 'Secondary target') target.lerp(blue, 0.6)
      const mat = mesh.material
      mesh.visible = !isolated || !selected || data.muscleId === selected || data.contextType === 'bone'
      if (
        mesh.visible &&
        Math.abs(mat.color.r - target.r) +
          Math.abs(mat.color.g - target.g) +
          Math.abs(mat.color.b - target.b) >
          0.003
      ) {
        mat.color.lerp(target, blend)
        moving = true
      }
      mat.emissive.setHex(active ? 0x3b180d : 0)
    }
    renderer.render(scene, rig.camera)
    if (moving) invalidate()
  }
  function invalidate() {
    if (!closed && !frame) frame = requestAnimationFrame(draw)
  }
  rig.orbit.addEventListener('change', invalidate)
  function resize() {
    const w = Math.max(1, canvas.clientWidth),
      h = Math.max(1, canvas.clientHeight)
    renderer.setSize(w, h, false)
    rig.camera.aspect = w / h
    rig.camera.updateProjectionMatrix()
    if (!ready) rig.go(view, true)
    invalidate()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  function hit(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((e.clientY - rect.top) / rect.height) * 2,
    )
    ray.setFromCamera(pointer, rig.camera)
    const mesh = ray.intersectObjects(
      parts.filter((p) => p.visible),
      false,
    )[0]?.object
    return mesh?.userData.muscleId ? (mesh.userData as Muscle) : undefined
  }
  let down: { x: number; y: number } | undefined
  function setHover(muscle?: Muscle) {
    if (hover === (muscle?.muscleId ?? '')) return
    hover = muscle?.muscleId ?? ''
    events.hover(muscle)
    canvas.style.cursor = hover ? 'pointer' : 'grab'
    invalidate()
  }
  const opts = { signal: controller.signal }
  // OrbitControls uses vertical wheel input for zoom. Handle horizontal
  // trackpad swipes before its wheel listener so the same gesture only rotates.
  canvas.addEventListener('wheel', (e) => {
    if (e.ctrlKey || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
    e.preventDefault()
    e.stopImmediatePropagation()
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientWidth : 1
    rig.rotateBy(-2 * Math.PI * e.deltaX * unit / Math.max(1, canvas.clientHeight))
  }, { ...opts, capture: true, passive: false })
  canvas.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    rig.rotateBy((e.key === 'ArrowRight' ? 1 : -1) * Math.PI / 6)
  }, opts)
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (!e.buttons && e.pointerType !== 'touch') setHover(hit(e))
    },
    opts,
  )
  canvas.addEventListener('pointerleave', () => setHover(), opts)
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      down = e.isPrimary ? { x: e.clientX, y: e.clientY } : undefined
    },
    opts,
  )
  canvas.addEventListener(
    'pointercancel',
    () => {
      down = undefined
    },
    opts,
  )
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (down && Math.hypot(down.x - e.clientX, down.y - e.clientY) < 5) events.pick(hit(e))
      down = undefined
    },
    opts,
  )
  canvas.addEventListener('webglcontextlost', events.fail, opts)

  async function load() {
    const res = await fetch('/anatomy/atlas.glb', opts)
    if (!res.ok) throw new Error('Asset unavailable')
    const gltf = await new GLTFLoader().parseAsync(await res.arrayBuffer(), '')
    gltf.scene.traverse((node) => {
      if (!(node instanceof T.Mesh)) return
      const mesh = node as Part
      materials.add(mesh.material)
      if (closed) {
        mesh.geometry.dispose()
        mesh.material.dispose()
        return
      }
      mesh.material = mesh.material.clone()
      materials.add(mesh.material)
      const m = mesh.material,
        data = mesh.userData
      const bone = data.contextType === 'bone',
        connective = data.contextType === 'connective'
      m.color.set(bone ? '#c8b9a6' : connective ? '#c6ada0' : '#a65044')
      if (data.key) {
        const tint = [...String(data.key)].reduce((h, c) => h + c.charCodeAt(0), 0) % 13
        m.color.offsetHSL(tint * 0.0008, 0, (tint - 6) * 0.003)
        m.map = fibers
        m.bumpMap = fibers
        m.bumpScale = 0.00018
      }
      colors.set(mesh, m.color.clone())
      data.targetRole = roleFor(exercise, data.key ?? '')
      m.roughness = 0.56
      mesh.castShadow = mesh.receiveShadow = true
      parts.push(mesh)
    })
    if (closed) return
    scene.add(gltf.scene)
    const bounds = new T.Box3().setFromObject(gltf.scene)
    bounds.getCenter(rig.center)
    rig.orbit.target.copy(rig.center)
    resize()
    ready = true
    renderer.shadowMap.needsUpdate = true
    events.ready(
      parts
        .filter((p) => p.userData.muscleId)
        .map((p) => p.userData as Muscle)
        .sort((a, b) => a.label.localeCompare(b.label) || a.side.localeCompare(b.side)),
    )
  }
  load().catch((error) => {
    if (closed) return
    console.error('Anatomy atlas failed to load', error)
    events.fail()
  })
  return {
    rotate(angle: number) {
      rig.rotateBy(angle)
      invalidate()
    },
    orient(next: BodyView) {
      view = next
      rig.go(view, !ready)
      invalidate()
    },
    select(id: string, isolate: boolean) {
      renderer.shadowMap.needsUpdate = true
      selected = id
      isolated = isolate
      invalidate()
    },
    exercise(name: string) {
      exercise = name
      for (const p of parts) p.userData.targetRole = roleFor(name, p.userData.key ?? '')
      invalidate()
    },
    dispose() {
      closed = true
      controller.abort()
      cancelAnimationFrame(frame)
      observer.disconnect()
      rig.orbit.dispose()
      parts.forEach((p) => p.geometry.dispose())
      materials.forEach((m) => m.dispose())
      fibers.dispose()
      key.shadow.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
