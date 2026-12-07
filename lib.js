// The library's 3D viewer. A machine plays its recorded assembly (each part's
// approach offset, in the inventor's order) and then its recorded drive, with
// createMotion from kinematics.mjs: the same player as the inventions page.
// A single part opens in the same viewer on its own.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createMotion } from './kinematics.mjs'

const ORANGE = 0xee7a1a, BLUE = 0x1d5fc4, GREY = 0xdcd8cc, GREEN = 0x1f8a52
const loader = new GLTFLoader()

// Part GLBs hold millimetre, Z-up meshes under a root node that turns them to
// metres, Y-up. Dropping that node's transform gives the part in its STEP frame,
// the frame the motion tests use.
async function partMm(url) {
  const scene = (await loader.loadAsync(url)).scene
  const root = scene.children[0]
  root.rotation.set(0, 0, 0); root.quaternion.identity(); root.scale.set(1, 1, 1); root.position.set(0, 0, 0)
  return scene
}

function paint(obj, color, extra = {}) {
  obj.traverse((m) => {
    if (!m.isMesh) return
    m.material = new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.02, ...extra })
    m.castShadow = m.receiveShadow = true
  })
}

export function viewer(el) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.domElement.className = 'gl'
  el.prepend(renderer.domElement)
  const scene = new THREE.Scene()
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
  scene.environmentIntensity = 0.6
  const key = new THREE.DirectionalLight(0xffffff, 1.6)
  key.castShadow = true
  scene.add(key, key.target)
  const floor = new THREE.Mesh(new THREE.CircleGeometry(2000, 64), new THREE.ShadowMaterial({ opacity: 0.25 }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(floor)
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 10000)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  const ticks = new Set()
  const size = () => {
    const w = el.clientWidth, h = el.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  new ResizeObserver(size).observe(el)
  size()
  let last = performance.now()
  renderer.setAnimationLoop((t) => {
    const dt = Math.min(0.05, (t - last) / 1000); last = t
    for (const f of ticks) f(dt)
    controls.update()
    renderer.render(scene, camera)
  })
  return {
    scene, camera, controls, ticks,
    frame(box, dir, pad = 1.2) {
      const c = box.getCenter(new THREE.Vector3())
      const r = box.getSize(new THREE.Vector3()).length() / 2 || 1
      const dist = (r * pad) / Math.sin((camera.fov * Math.PI) / 360) / Math.min(1, camera.aspect)
      camera.position.copy(c).add(new THREE.Vector3(...dir).normalize().multiplyScalar(dist))
      controls.target.copy(c)
      camera.near = dist / 100; camera.far = dist * 20; camera.updateProjectionMatrix()
      floor.position.y = box.min.y - 0.05
      key.position.copy(c).add(new THREE.Vector3(r * 2, r * 4, r * 3))
      key.target.position.copy(c)
      const s = key.shadow.camera
      s.left = s.bottom = -r * 2; s.right = s.top = r * 2; s.far = r * 12
      s.updateProjectionMatrix()
    },
    clear() { for (const o of [...scene.children]) if (o.userData.owned) scene.remove(o); ticks.clear() },
  }
}

/**
 * Play a machine: recorded assembly, then its recorded drive, looping.
 * @param v - a viewer
 * @param model - the motion test with each part's `glb` path
 * @param opts.up - 'z' for plate machines, 'y' for upright ones (from the mechanism's machine frame)
 * @param onFrame - called with createMotion's frame (step note, phase) as it changes
 */
export async function playMachine(v, model, { up = 'z', onFrame } = {}) {
  v.clear()
  const root = new THREE.Group()
  root.userData.owned = true
  root.rotation.x = up === 'z' ? -Math.PI / 2 : 0
  const movers = model.joints.filter((j) => j.type !== 'rigid').map((j) => j.b.part)
  const groups = []
  await Promise.all(model.parts.map(async (p) => {
    if (!p.glb) return
    const mesh = await partMm(p.glb)
    const mi = movers.indexOf(p.name)
    paint(mesh, /^flat-key/.test(p.name) ? GREEN : mi === 0 ? ORANGE : mi > 0 ? BLUE : GREY)
    const g = new THREE.Group()
    g.add(mesh)
    g.matrixAutoUpdate = false
    g.userData = { part: p.name, still: mi < 0, home: new THREE.Matrix4().makeTranslation(...(p.place?.translate || [0, 0, 0])) }
    root.add(g)
    groups.push(g)
  }))
  v.scene.add(root)
  const recorded = (model.assembly || []).length > 0
  const steps = model.assembly?.length || 1
  const motion = createMotion(model, { step: Math.max(0.9, Math.min(1.8, 16 / steps)), hold: 1.0, pass: 4, passes: 2 })
  const move = new THREE.Matrix4()
  const pose = (t) => {
    const f = motion.frame(t)
    for (const g of groups) {
      const p = f.parts[g.userData.part]
      if (!p) continue
      g.visible = p.visible
      g.matrix.makeTranslation(...p.offset).multiply(move.fromArray(p.matrix)).multiply(g.userData.home)
      g.matrixWorldNeedsUpdate = true
    }
    return f
  }
  pose(motion.asmEnd + 0.01)
  root.updateMatrixWorld(true)
  v.frame(new THREE.Box3().setFromObject(root), up === 'z' ? [0.8, 1.1, 1.2] : [0.35, 0.4, 1.4])
  // Without a recorded order there is no assembly to show: the machine runs from assembled.
  let t = recorded ? 0 : motion.asmEnd
  let last = ''
  v.ticks.add((dt) => {
    t += dt
    if (t >= motion.total) t = recorded ? 0 : motion.asmEnd
    const f = pose(t)
    const key = f.step ? `${f.step.index}` : f.phase
    if (key !== last) { last = key; onFrame?.(f, { recorded, steps: motion.steps.length }) }
  })
  return {
    replay() { t = recorded ? 0 : motion.asmEnd },
    xray(on) {
      for (const g of groups) if (g.userData.still) g.traverse((m) => {
        if (!m.isMesh) return
        m.material.transparent = on; m.material.opacity = on ? 0.2 : 1; m.material.depthWrite = !on; m.material.needsUpdate = true
      })
    },
  }
}

/** One part on its own, in its STEP frame (Z up). */
export async function showPart(v, url) {
  v.clear()
  const g = new THREE.Group()
  g.userData.owned = true
  g.rotation.x = -Math.PI / 2
  const mesh = await partMm(url)
  paint(mesh, ORANGE)
  g.add(mesh)
  v.scene.add(g)
  g.updateMatrixWorld(true)
  v.frame(new THREE.Box3().setFromObject(g), [0.8, 1.0, 1.2], 1.1)
}
