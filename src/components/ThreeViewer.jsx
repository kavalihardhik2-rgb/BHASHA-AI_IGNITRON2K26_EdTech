import { useEffect, useRef, useState } from 'react'
import { Spinner } from './ui'

// Three.js viewer for 3D Explore and the Shapes lab (PRD section 9). The library is loaded only when a model is opened,
// so other pages stay light. The same .glb files and hotspot metadata as before are used; the classic model-viewer
// (with AR) remains available as a fallback on the 3D page.

let threePromise = null
function loadThree() {
  threePromise =
    threePromise ||
    Promise.all([
      import('three'),
      import('three/examples/jsm/loaders/GLTFLoader.js'),
      import('three/examples/jsm/controls/OrbitControls.js'),
      import('three/examples/jsm/environments/RoomEnvironment.js'),
    ]).then(([THREE, { GLTFLoader }, { OrbitControls }, { RoomEnvironment }]) => ({ THREE, GLTFLoader, OrbitControls, RoomEnvironment }))
  threePromise.catch(() => { threePromise = null })
  return threePromise
}

// "30deg 70deg auto" (model-viewer orbit syntax, kept so the catalogue does not change) -> radians.
function parseOrbit(orbit) {
  const parts = (orbit || '0deg 75deg auto').trim().split(/\s+/)
  const ang = (v, d) => {
    if (!v || v === 'auto') return d
    const n = parseFloat(v)
    return v.endsWith('rad') ? n : (n * Math.PI) / 180
  }
  return { theta: ang(parts[0], 0), phi: ang(parts[1], (75 * Math.PI) / 180) }
}

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export default function ThreeViewer({ src, hotspots = [], selected, onSelect, initialOrbit, label, onLoadState, autoRotate, height }) {
  const wrapRef = useRef(null)
  const canvasHost = useRef(null)
  const btnRefs = useRef({})
  const api = useRef(null) // { focus(hotspot|null), reset(), setAutoRotate(bool), rotate(dTheta, dPhi), zoom(f) }
  const [state, setState] = useState('loading')

  // Build the scene once per model file.
  useEffect(() => {
    let disposed = false
    let raf = 0
    let cleanup = () => {}
    setState('loading')
    onLoadState?.('loading')
    loadThree()
      .then(({ THREE, GLTFLoader, OrbitControls, RoomEnvironment }) => {
        if (disposed) return
        const host = canvasHost.current
        let renderer
        try {
          renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' })
        } catch {
          throw new Error('webgl')
        }
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5)) // cap for low-cost phones
        renderer.outputColorSpace = THREE.SRGBColorSpace
        renderer.toneMapping = THREE.ACESFilmicToneMapping
        renderer.toneMappingExposure = 1.05
        host.appendChild(renderer.domElement)
        renderer.domElement.style.display = 'block'
        renderer.domElement.style.touchAction = 'pan-y'

        const scene = new THREE.Scene()
        const pmrem = new THREE.PMREMGenerator(renderer)
        const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
        scene.environment = envTex
        scene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 0.6))
        const sun = new THREE.DirectionalLight(0xffffff, 1.2)
        sun.position.set(3, 5, 4)
        scene.add(sun)

        const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 1000)
        const controls = new OrbitControls(camera, renderer.domElement)
        controls.enableDamping = true
        controls.dampingFactor = 0.08
        controls.autoRotateSpeed = 1.2
        controls.minPolarAngle = 0.05
        controls.maxPolarAngle = Math.PI - 0.05

        const size = () => {
          const w = host.clientWidth || 600
          const h = host.clientHeight || 400
          renderer.setSize(w, h, false)
          renderer.domElement.style.width = '100%'
          renderer.domElement.style.height = '100%'
          camera.aspect = w / h
          camera.updateProjectionMatrix()
        }
        const ro = new ResizeObserver(size)
        ro.observe(host)
        size()

        let home = null // { target, position }
        let fly = null // { target, position } the camera is moving towards
        let radius = 1
        controls.addEventListener('start', () => { fly = null }) // the user takes over

        const tmp = new THREE.Vector3()
        const toCam = new THREE.Vector3()
        const placeHotspots = () => {
          const w = host.clientWidth
          const h = host.clientHeight
          for (const hs of hotspotsRef.current) {
            const el = btnRefs.current[hs.id]
            if (!el) continue
            tmp.set(...hs.position)
            toCam.copy(camera.position).sub(tmp).normalize()
            const facing = hs.normal ? toCam.dot(tmp.clone().set(...hs.normal)) : 1
            tmp.project(camera)
            const visible = tmp.z < 1 && Math.abs(tmp.x) <= 1.05 && Math.abs(tmp.y) <= 1.05
            el.style.transform = `translate(${((tmp.x + 1) / 2) * w - 16}px, ${((1 - tmp.y) / 2) * h - 16}px)`
            el.style.visibility = visible ? 'visible' : 'hidden'
            el.style.opacity = facing < -0.1 ? '0.45' : '1'
          }
        }

        const loop = () => {
          raf = requestAnimationFrame(loop)
          if (fly) {
            controls.target.lerp(fly.target, 0.12)
            camera.position.lerp(fly.position, 0.12)
            if (camera.position.distanceTo(fly.position) < radius * 0.002) fly = null
          }
          controls.update()
          renderer.render(scene, camera)
          placeHotspots()
        }

        const orbitPosition = (target, theta, phi, dist) =>
          new THREE.Vector3(
            target.x + dist * Math.sin(phi) * Math.sin(theta),
            target.y + dist * Math.cos(phi),
            target.z + dist * Math.sin(phi) * Math.cos(theta),
          )

        new GLTFLoader().load(
          src,
          (gltf) => {
            if (disposed) return
            const model = gltf.scene
            scene.add(model)
            const box = new THREE.Box3().setFromObject(model)
            const sphere = box.getBoundingSphere(new THREE.Sphere())
            radius = sphere.radius || 1
            const dist = (radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.05
            camera.near = radius / 100
            camera.far = radius * 100
            camera.updateProjectionMatrix()
            controls.minDistance = radius * 0.3
            controls.maxDistance = radius * 6
            const { theta, phi } = parseOrbit(initialOrbit)
            home = { target: sphere.center.clone(), position: orbitPosition(sphere.center, theta, phi, dist) }
            controls.target.copy(home.target)
            camera.position.copy(home.position)
            controls.update()
            api.current = {
              focus(hs) {
                if (!hs) { fly = { target: home.target.clone(), position: home.position.clone() }; return }
                const t = new THREE.Vector3(...hs.position)
                const n = new THREE.Vector3(...(hs.normal || [0, 0, 1])).normalize()
                fly = { target: t, position: t.clone().add(n.multiplyScalar(radius * 1.1)) }
                if (reducedMotion()) { controls.target.copy(fly.target); camera.position.copy(fly.position); fly = null }
              },
              reset() { this.focus(null) },
              setAutoRotate(on) { controls.autoRotate = !!on && !reducedMotion() },
              rotate(dTheta, dPhi) {
                const off = camera.position.clone().sub(controls.target)
                const s = new THREE.Spherical().setFromVector3(off)
                s.theta += dTheta
                s.phi = Math.min(Math.max(s.phi + dPhi, 0.05), Math.PI - 0.05)
                camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(s))
                fly = null
              },
              zoom(f) {
                const off = camera.position.clone().sub(controls.target).multiplyScalar(f)
                const len = Math.min(Math.max(off.length(), controls.minDistance), controls.maxDistance)
                camera.position.copy(controls.target).add(off.setLength(len))
                fly = null
              },
            }
            api.current.setAutoRotate(autoRotateRef.current)
            const sel = hotspotsRef.current.find((h) => h.id === selectedRef.current)
            if (sel) api.current.focus(sel)
            setState('ready')
            onLoadState?.('ready')
          },
          undefined,
          () => {
            if (disposed) return
            setState('error')
            onLoadState?.('error')
          },
        )
        loop()

        cleanup = () => {
          cancelAnimationFrame(raf)
          ro.disconnect()
          controls.dispose()
          scene.traverse((o) => {
            o.geometry?.dispose?.()
            const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []
            mats.forEach((m) => {
              Object.values(m).forEach((v) => v?.isTexture && v.dispose())
              m.dispose()
            })
          })
          envTex.dispose()
          pmrem.dispose()
          renderer.dispose()
          renderer.domElement.remove()
          api.current = null
        }
      })
      .catch(() => {
        if (disposed) return
        setState('error')
        onLoadState?.('error')
      })
    return () => {
      disposed = true
      cleanup()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src])

  // Latest props for the render loop, without rebuilding the scene.
  const hotspotsRef = useRef(hotspots)
  const selectedRef = useRef(selected)
  const autoRotateRef = useRef(autoRotate)
  hotspotsRef.current = hotspots
  selectedRef.current = selected
  autoRotateRef.current = autoRotate

  useEffect(() => {
    if (state !== 'ready' || !api.current) return
    api.current.focus(hotspots.find((h) => h.id === selected) || null)
  }, [selected, state]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    api.current?.setAutoRotate(autoRotate)
  }, [autoRotate, state])

  const onKeyDown = (e) => {
    const a = api.current
    if (!a) return
    const step = 0.15
    const map = {
      ArrowLeft: () => a.rotate(-step, 0), ArrowRight: () => a.rotate(step, 0), ArrowUp: () => a.rotate(0, -step),
      ArrowDown: () => a.rotate(0, step), '+': () => a.zoom(0.85), '=': () => a.zoom(0.85), '-': () => a.zoom(1.18), '0': () => a.reset(),
    }
    if (map[e.key]) {
      e.preventDefault()
      map[e.key]()
    }
  }

  return (
    <div ref={wrapRef} data-viewer="three" data-loaded={state === 'ready' ? 'true' : 'false'}
      className="relative overflow-hidden rounded-2xl bg-ink-950"
      style={{ width: '100%', height: height || 'min(62vh, 520px)', minHeight: 340 }}>
      <div ref={canvasHost} className="absolute inset-0" tabIndex={0} role="img" onKeyDown={onKeyDown}
        aria-label={`3D model: ${label}. Drag or use the arrow keys to turn, plus and minus to zoom, 0 to reset.`} />
      {hotspots.map((h, i) => (
        <button
          key={h.id}
          ref={(el) => { btnRefs.current[h.id] = el }}
          onClick={() => onSelect(h.id)}
          aria-label={`${i + 1}: ${h.label}`}
          style={{ position: 'absolute', left: 0, top: 0, visibility: 'hidden' }}
          className={`hotspot flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-bold shadow-lg ${
            selected === h.id ? 'z-10 border-white bg-marigold-400 text-ink-950' : 'border-white bg-ink-900/85 text-white hover:bg-ink-700'
          }`}
        >
          {i + 1}
        </button>
      ))}
      {state === 'loading' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-white">
          <Spinner label="Loading 3D model…" />
        </div>
      )}
      {state === 'ready' && (
        <>
          <p className="pointer-events-none absolute left-3 top-3 rounded-md bg-ink-950/60 px-2 py-1 text-xs text-white/85">
            Drag to turn · pinch or scroll to zoom · tap a number
          </p>
          <button onClick={() => api.current?.reset()} className="absolute bottom-3 left-3 rounded-lg bg-white/90 px-3 py-1.5 text-sm font-semibold text-ink-900">
            Reset view
          </button>
        </>
      )}
      {state === 'error' && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-white">
          <p>This device could not show the 3D model. Every part is still listed below.</p>
        </div>
      )}
    </div>
  )
}
