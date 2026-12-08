// Turn, pan and zoom for every invention viewer: the inventions page, the inventor's canvases it
// hosts, and the library and story pages (lib.js). A drop-in OrbitControls, so a host only
// changes its import. What it adds:
//   - a small view bar on the canvas: Home, Front, Side, Top, 3/4, Spin
//   - eased moves between views, keeping the current distance
//   - zoom to the cursor; right-drag or shift-drag pans
//   - keys while the canvas has focus: arrows turn 15°, + and - zoom, 0 goes home
//   - on a page that scrolls, the wheel scrolls the page until the canvas is clicked,
//     so a reader passing a viewer does not get stuck zooming it
// The world is Y up (hosts turn Z-up machines so). Front looks along -Z, Side along -X.
import * as THREE from 'three'
import { OrbitControls as Base } from 'three/addons/controls/OrbitControls.js'

const VIEWS = {
  front: new THREE.Vector3(0, 0, 1),
  side: new THREE.Vector3(1, 0, 0),
  top: new THREE.Vector3(0, 1, 0.0001),
  iso: new THREE.Vector3(1, 0.8, 1.25),
}
const STEP = Math.PI / 12
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

const CSS = `
.vc-bar { position: absolute; right: 10px; bottom: 10px; z-index: 1; display: flex; gap: 2px; padding: 3px;
  border-radius: 8px; background: var(--al-surface, rgba(255,255,255,.82)); border: 1px solid var(--al-border, rgba(0,0,0,.12));
  backdrop-filter: blur(6px); font: 12px/1 var(--al-font-sans, system-ui, sans-serif); user-select: none; }
.vc-bar button { all: unset; cursor: pointer; padding: 6px 8px; border-radius: 5px; color: var(--al-text-muted, #444); }
.vc-bar button:hover { background: var(--al-surface-2, rgba(0,0,0,.07)); color: var(--al-text, #111); }
.vc-bar button[aria-pressed="true"] { color: var(--al-accent, #c2410c); }
.vc-bar button:focus-visible { outline: 2px solid var(--al-accent, #c2410c); }
.vc-tip { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: 1; pointer-events: none;
  padding: 8px 12px; border-radius: 6px; background: rgba(20,18,15,.78); color: #fff; font: 13px var(--al-font-sans, system-ui, sans-serif);
  opacity: 0; transition: opacity .2s; }
.vc-tip.on { opacity: 1; }
canvas.vc-canvas:focus { outline: none; }
`

export class OrbitControls extends Base {
  constructor(camera, dom) {
    super(camera, dom)
    this.enableDamping = true
    this.screenSpacePanning = true
    this.zoomToCursor = true
    this.home = null
    this._tween = null
    this._engaged = false
    dom.viewControls = this // for page scripts and debugging: canvas.viewControls.view("top")
    // Any hand on the model stops the spin and fixes Home if the host never set one.
    this.addEventListener('start', () => {
      if (!this.home) this.saveHome()
      this._tween = null
      this.autoRotate = false
    })
    const host = dom.parentElement
    if (!host || typeof document === 'undefined') return
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative'
    if (!document.getElementById('vc-style')) {
      const s = document.createElement('style'); s.id = 'vc-style'; s.textContent = CSS; document.head.append(s)
    }
    this._bar(host)
    this._keys(dom)
    this._wheelGate(host, dom)
  }

  /** Keep the current view as Home. Hosts call it after they frame a machine. */
  saveHome() {
    this.home = { target: this.target.clone(), position: this.object.position.clone() }
  }

  /** Ease to Home, or to a named view (front, side, top, iso) at the current distance. */
  view(name) {
    if (name === 'home') {
      if (!this.home) return
      return this._go(this.home.position, this.home.target)
    }
    const dist = this.object.position.distanceTo(this.target)
    this._go(this.target.clone().add(VIEWS[name].clone().normalize().multiplyScalar(dist)), this.target)
  }

  /** Turn about the target by angles in radians (left/right, up/down), eased. */
  turn(dTheta, dPhi) {
    const off = this.object.position.clone().sub(this.target)
    const s = new THREE.Spherical().setFromVector3(off)
    s.theta += dTheta
    s.phi = THREE.MathUtils.clamp(s.phi + dPhi, 0.01, Math.PI - 0.01)
    this._go(this.target.clone().add(new THREE.Vector3().setFromSpherical(s)), this.target)
  }

  /** Move toward (k < 1) or away from (k > 1) the target, eased. */
  zoomBy(k) {
    const off = this.object.position.clone().sub(this.target).multiplyScalar(k)
    const len = THREE.MathUtils.clamp(off.length(), this.minDistance, this.maxDistance)
    this._go(this.target.clone().add(off.setLength(len)), this.target)
  }

  update(dt) {
    // Hosts that never call saveHome get the view they first draw as Home.
    if (!this.home) this.saveHome()
    const tw = this._tween
    if (tw) {
      const t = Math.min(1, (performance.now() - tw.t0) / tw.ms), e = ease(t)
      // Ease in spherical terms about a moving target, so the camera swings round, not through.
      const s = new THREE.Spherical(
        tw.a.radius + (tw.b.radius - tw.a.radius) * e,
        tw.a.phi + (tw.b.phi - tw.a.phi) * e,
        tw.a.theta + tw.dTheta * e)
      this.target.lerpVectors(tw.ta, tw.tb, e)
      this.object.position.copy(this.target).add(new THREE.Vector3().setFromSpherical(s))
      this.object.lookAt(this.target)
      if (t >= 1) this._tween = null
    }
    if (this._spin && this._spin.getAttribute('aria-pressed') !== String(this.autoRotate)) {
      this._spin.setAttribute('aria-pressed', String(this.autoRotate))
    }
    return super.update(dt)
  }

  _go(position, target, ms = 450) {
    this.autoRotate = false
    // Drop any drag the damping is still easing out, or it fights the move.
    this._sphericalDelta?.set(0, 0, 0); this._panOffset?.set(0, 0, 0); if ('_scale' in this) this._scale = 1
    const ta = this.target.clone(), tb = target.clone()
    const a = new THREE.Spherical().setFromVector3(this.object.position.clone().sub(ta))
    const b = new THREE.Spherical().setFromVector3(position.clone().sub(tb))
    let dTheta = b.theta - a.theta
    dTheta = Math.atan2(Math.sin(dTheta), Math.cos(dTheta))
    this._tween = { t0: performance.now(), ms, a, b, ta, tb, dTheta }
  }

  _bar(host) {
    const bar = document.createElement('div'); bar.className = 'vc-bar'
    const items = [
      ['home', '⟲', 'Home view (0)'], ['front', 'Front', 'Look from the front'], ['side', 'Side', 'Look from the side'],
      ['top', 'Top', 'Look from above'], ['iso', '3/4', 'Three-quarter view'], ['spin', 'Spin', 'Turn slowly on its own'],
    ]
    for (const [id, label, title] of items) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.title = title
      b.setAttribute('aria-label', title)
      if (id === 'spin') { this._spin = b; b.setAttribute('aria-pressed', String(this.autoRotate)) }
      b.addEventListener('pointerdown', (e) => e.stopPropagation())
      b.addEventListener('click', (e) => {
        e.stopPropagation()
        if (id === 'spin') { this._tween = null; this.autoRotate = !this.autoRotate } else this.view(id)
      })
      bar.append(b)
    }
    host.append(bar)
  }

  _keys(dom) {
    dom.classList.add('vc-canvas')
    if (!dom.hasAttribute('tabindex')) dom.tabIndex = 0
    dom.addEventListener('pointerdown', () => dom.focus({ preventScroll: true }))
    dom.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const act = {
        ArrowLeft: () => this.turn(-STEP, 0), ArrowRight: () => this.turn(STEP, 0),
        ArrowUp: () => this.turn(0, -STEP), ArrowDown: () => this.turn(0, STEP),
        '+': () => this.zoomBy(0.8), '=': () => this.zoomBy(0.8), '-': () => this.zoomBy(1.25),
        '0': () => this.view('home'), Home: () => this.view('home'),
      }[e.key]
      if (!act) return
      e.preventDefault(); e.stopPropagation(); act()
    })
  }

  _wheelGate(host, dom) {
    const tip = document.createElement('div'); tip.className = 'vc-tip'; tip.textContent = 'Click the model, then scroll to zoom'
    host.append(tip)
    let hide = null
    const scrolls = () => { const s = document.scrollingElement; return !!s && s.scrollHeight > innerHeight + 2 }
    dom.addEventListener('pointerdown', () => { this._engaged = true; tip.classList.remove('on') })
    host.addEventListener('pointerleave', () => { this._engaged = false })
    // Capture on the host runs before the controls' own wheel listener on the canvas.
    host.addEventListener('wheel', () => {
      this.enableZoom = this._engaged || !scrolls()
      if (this.enableZoom) return
      tip.classList.add('on'); clearTimeout(hide); hide = setTimeout(() => tip.classList.remove('on'), 1400)
    }, { capture: true, passive: true })
  }
}
