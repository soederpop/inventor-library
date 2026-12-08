// The library's 3D viewer, with the inventions page's own players:
//   Simulate  createSimMotion: the recorded assembly, then every physics-sim scenario
//             played from the trace Godot recorded (gravity, springs, friction, pushes).
//   Assemble  createMotion: the recorded assembly, then the motion proof's drive.
//   Use it    use.mjs (locks, chests, gearboxes) or operate.mjs (the stylus adders):
//             one button per thing a person does, each playing the proof's own drives.
//   Draw      draw.mjs: the drawing machines posed from the proof's pen trace, with the ink.
//   Time-lapse timelapse.mjs: the calendars turned once a day, beside the real calendar.
// Nothing here makes up motion; see each module's header for the blends it adds.
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OrbitControls } from './view-controls.mjs'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createMotion, createSimMotion } from './kinematics.mjs'
import { createUser, USES } from './use.mjs'
import { createOperator, ADDERS } from './operate.mjs'
import { createDrawing, paintTrace, paperAxes, onPaper } from './draw.mjs'
import { createTimelapse, CALENDARS } from './timelapse.mjs'

export { USES, ADDERS, CALENDARS, paintTrace }
const ORANGE = 0xee7a1a, BLUE = 0x1d5fc4, GREY = 0xdcd8cc, GREEN = 0x1f8a52
const GLOW = new THREE.Color(0xd23c3c), DARK = new THREE.Color(0)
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
  let tick = null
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
    tick?.(dt)
    controls.update()
    renderer.render(scene, camera)
  })
  return {
    scene, camera, controls,
    set tick(f) { tick = f },
    frame(box, dir, pad = 1.2) {
      const c = box.getCenter(new THREE.Vector3())
      const r = box.getSize(new THREE.Vector3()).length() / 2 || 1
      const dist = (r * pad) / Math.sin((camera.fov * Math.PI) / 360) / Math.min(1, camera.aspect)
      camera.position.copy(c).add(new THREE.Vector3(...dir).normalize().multiplyScalar(dist))
      controls.target.copy(c)
      controls.update(); controls.saveHome()
      camera.near = dist / 100; camera.far = dist * 20; camera.updateProjectionMatrix()
      floor.position.y = box.min.y - 0.05
      key.position.copy(c).add(new THREE.Vector3(r * 2, r * 4, r * 3))
      key.target.position.copy(c)
      const s = key.shadow.camera
      s.left = s.bottom = -r * 2; s.right = s.top = r * 2; s.far = r * 12
      s.updateProjectionMatrix()
    },
    clear() { tick = null; for (const o of [...scene.children]) if (o.userData.owned) scene.remove(o) },
  }
}

/**
 * Load a machine into a viewer, posed assembled at rest.
 * @param d - the invention detail (parts with `glb`, joints, drives, assembly, sim)
 * @param up - 'z' for plate machines, 'y' for upright ones (from the mechanism's machine frame)
 * @returns a machine you can start in a mode: machine.start('sim' | 'assemble' | 'use', hooks)
 */
export async function loadMachine(v, d, { up = 'z' } = {}) {
  v.clear()
  const root = new THREE.Group()
  root.userData.owned = true
  root.rotation.x = up === 'z' ? -Math.PI / 2 : 0
  const movers = d.joints.filter((j) => j.type !== 'rigid').map((j) => j.b.part)
  const groups = []
  await Promise.all(d.parts.map(async (p) => {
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

  const move = new THREE.Matrix4()
  // As inventions.html: approach offset, then joint motion, then the part's home place.
  const apply = (f) => {
    const glow = new Set(f.glow || [])
    for (const g of groups) {
      const p = f.parts[g.userData.part]
      if (!p) continue
      g.visible = p.visible ?? true
      g.matrix.makeTranslation(...(p.offset || [0, 0, 0])).multiply(move.fromArray(p.matrix)).multiply(g.userData.home)
      g.matrixWorldNeedsUpdate = true
      const on = glow.has(g.userData.part)
      if (g.userData.glowing !== on) {
        g.userData.glowing = on
        g.traverse((m) => { if (m.isMesh) m.material.emissive.copy(on ? GLOW : DARK) })
      }
    }
  }

  const assembled = createMotion(d)
  apply(assembled.frame(assembled.asmEnd + 0.01))
  root.updateMatrixWorld(true)
  // Frame the machine, not a part waiting off to the side (the lock's wrong key sits 100 mm
  // behind the right one): leave out parts far further from the middle than the rest.
  const centres = groups.map((g) => new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3()))
  const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0
  const mid = new THREE.Vector3(median(centres.map((c) => c.x)), median(centres.map((c) => c.y)), median(centres.map((c) => c.z)))
  const dist = centres.map((c) => c.distanceTo(mid))
  const limit = Math.max(3 * median(dist), 1e-6)
  const box = new THREE.Box3()
  groups.forEach((g, i) => { if (dist[i] <= limit || groups.length < 4) box.expandByObject(g) })
  v.frame(box, up === 'z' ? [0.8, 1.1, 1.2] : [0.35, 0.4, 1.4])

  const recorded = (d.assembly || []).length > 0
  const hasSim = (d.sim?.scenarios || []).some((s) => s.trace?.length)
  const usable = !!(USES[d.slug] || ADDERS[d.slug])
  const drawable = !!d.traceFile?.traces?.some((t) => t.samples?.length > 1)
  const calendar = !!CALENDARS[d.slug]
  const size = box.getSize(new THREE.Vector3()).length()
  let xrayOn = false, extras = []
  const dropExtras = () => { for (const o of extras) o.parent?.remove(o); extras = [] }
  const byPart = (name) => groups.find((g) => g.userData.part === name)

  // Draw: ink as line segments in the paper part's own frame, so it moves with the paper,
  // and a dot on the pen tip. As inventions.html, with a sheet under the ink so it reads.
  function ink(dr) {
    dropExtras()
    const t = dr.trace, paperG = byPart(dr.paper.part), axes = paperAxes(dr.paper)
    const out = { segs: null, line: null, tip: null }
    if (paperG) {
      const home = paperG.userData.home.elements.slice(12, 15)
      const local = (w) => [w[0] - home[0], w[1] - home[1], w[2] - home[2]]
      const pos = [], segs = new Int32Array(t.samples.length)
      for (let i = 1; i < t.samples.length; i++) {
        const a = t.samples[i - 1], b = t.samples[i]
        segs[i] = segs[i - 1]
        if (!(a[3] && b[3])) continue
        for (const q of [a, b]) pos.push(...local(onPaper(dr.paper, axes, q[1], q[2], 0.15)))
        segs[i]++
      }
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      geo.setDrawRange(0, 0)
      out.line = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x141414 }))
      out.segs = segs
      const xs = t.samples.map((q) => q[1]), ys = t.samples.map((q) => q[2]), m = 6
      const [x0, x1, y0, y1] = [Math.min(...xs) - m, Math.max(...xs) + m, Math.min(...ys) - m, Math.max(...ys) + m]
      const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => local(onPaper(dr.paper, axes, x, y, 0.08)))
      const sg = new THREE.BufferGeometry()
      sg.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => c[i]), 3))
      const sheet = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0xfbfaf6, side: THREE.DoubleSide, transparent: true, opacity: 0.92, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }))
      paperG.add(out.line, sheet)
      extras.push(out.line, sheet)
    }
    const pen = dr.pens.find((x) => x.name === t.pen), penG = pen && byPart(pen.part)
    if (penG) {
      const home = penG.userData.home.elements.slice(12, 15)
      out.tip = new THREE.Mesh(new THREE.SphereGeometry(Math.max(0.6, size * 0.006), 16, 12), new THREE.MeshBasicMaterial({ color: 0xdd3333 }))
      out.tip.position.set(pen.point[0] - home[0], pen.point[1] - home[1], pen.point[2] - home[2])
      penG.add(out.tip)
      extras.push(out.tip)
    }
    return out
  }

  return {
    recorded, hasSim, usable, drawable, calendar,
    xray(on) {
      xrayOn = on
      for (const g of groups) if (g.userData.still) g.traverse((m) => {
        if (!m.isMesh) return
        m.material.transparent = on; m.material.opacity = on ? 0.2 : 1; m.material.depthWrite = !on; m.material.needsUpdate = true
      })
    },
    /**
     * @param mode - 'sim' | 'assemble' | 'use' | 'draw' | 'lapse'
     * @param hooks.onHud(lines) - text for the viewer's heads-up display
     * @param hooks.onUse(u) - for 'use': the user or operator, to draw its buttons
     * @param hooks.onDraw(trace, upto) - for 'draw': paint the flat figure (paintTrace)
     * @param hooks.onNote(text) - for 'lapse': what the calendar gets right and wrong
     */
    start(mode, { onHud, onUse, onDraw, onNote } = {}) {
      let shown = ''
      const hud = (lines) => { const s = lines.join('\n'); if (s !== shown) { shown = s; onHud?.(lines) } }
      dropExtras()
      if (mode === 'draw') {
        const dr = createDrawing(d, d.traceFile)
        let pen = ink(dr)
        v.tick = (dt) => {
          dr.advance(dt)
          const f = dr.frame(), t = dr.trace
          apply(f)
          if (pen.line) pen.line.geometry.setDrawRange(0, 2 * pen.segs[Math.min(t.samples.length - 1, Math.floor(f.upto))])
          if (pen.tip) pen.tip.material.color.set(f.down ? 0xdd3333 : 0x999999)
          onDraw?.(t, f.upto)
          const sim = t.unit === 's'
          const checks = [...(d.proof?.checks || []), ...(d.sim?.checks || [])].filter((c) => c.label.startsWith(`trace ${t.name}: `))
          hud([`Drawing ${dr.index + 1} of ${dr.traces.length} · ${t.name}`,
            `${sim ? `t ${f.at.toFixed(1)} of ${f.end.toFixed(1)} s` : `step ${Math.round(f.at)} of ${Math.round(f.end)}`} · pen ${f.down ? 'down' : 'up'} · ${dr.speed}x`,
            ...(checks.length ? checks.slice(0, 3).map((c) => `${c.pass ? '✓' : '✗'} ${c.label.slice(`trace ${t.name}: `.length)}`) : [`Traced from ${t.source}: the pen tip read on the paper at every sample.`])])
        }
        return { pick(n) { dr.pick(dr.index + n); pen = ink(dr) }, faster: () => dr.faster(), slower: () => dr.slower() }
      }
      if (mode === 'lapse') {
        const tl = createTimelapse(d, d.slug)
        let note = ''
        v.tick = (dt) => {
          tl.advance(dt)
          const f = tl.frame()
          apply(f)
          const sp = tl.speed
          hud([`Today    ${f.real}`, `Machine  ${f.machine}  ${f.agrees ? '✓' : '✗ needs a hand correction'}`,
            `Speed    ${sp < 1 ? `1 day every ${1 / sp} s` : `${sp} day${sp === 1 ? '' : 's'} a second`}`])
          const n = `${tl.spec.note} A time-lapse of the mechanism's rule, posed like its motion test${f.restOnly ? '; at this speed each day is shown at rest' : ''}.`
          if (n !== note) { note = n; onNote?.(n) }
        }
        return { faster: () => tl.faster(), slower: () => tl.slower() }
      }
      if (mode === 'use') {
        const user = USES[d.slug] ? createUser(d, d.slug) : createOperator(d, d.slug)
        const kind = USES[d.slug] ? 'use' : 'operate'
        onUse?.(user, kind)
        v.tick = (dt) => {
          user.advance(dt)
          const f = user.frame()
          apply(f)
          hud(kind === 'use' ? [...f.status, f.doing || 'Ready'] : [`Reads ${f.reading}`, f.doing ? `Now: ${f.doing}${f.queued ? ` · ${f.queued} more` : ''}` : 'Ready'])
        }
        return user
      }
      const motion = mode === 'sim' ? createSimMotion(d) : createMotion(d, { step: Math.max(0.9, Math.min(1.8, 16 / ((d.assembly || []).length || 1))) })
      // Without a recorded order there is no assembly to show: start assembled.
      let t = recorded ? 0 : motion.asmEnd
      v.tick = (dt) => {
        t += dt
        if (t >= motion.total) t = recorded ? 0 : motion.asmEnd
        const f = motion.frame(t)
        apply(f)
        if (f.step && recorded) return hud([`Assembly ${f.step.index} of ${f.step.count}`, f.step.note])
        const sc = f.scenario
        if (sc) {
          const checks = (d.sim.checks || []).filter((c) => c.label.startsWith(`${sc.name}: `))
          const ok = checks.every((c) => c.pass)
          return hud([`Physics sim ${sc.index} of ${sc.count} · ${sc.name} · ${ok ? 'PASS' : 'FAIL'}`,
            `t ${sc.time.toFixed(2)} of ${sc.seconds} s${sc.slow > 1.05 ? `, played ${sc.slow.toFixed(1)}x slower` : ''}`,
            ...checks.filter((c) => !/held together$/.test(c.label)).slice(0, 3).map((c) => `${c.pass ? '✓' : '✗'} ${c.label.slice(sc.name.length + 2)}`)])
        }
        return hud([mode === 'sim' ? 'Physics sim' : f.phase === 'run' ? "Running the motion proof's drive" : 'Assembled'])
      }
      // total and asmEnd let a page (the story) know how long one pass plays.
      return { replay() { t = recorded ? 0 : motion.asmEnd }, total: motion.total, asmEnd: motion.asmEnd, recorded }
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
