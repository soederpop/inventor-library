// Draw mode for the drawing machines: plays what the pen draws, from the trace the factory wrote
// in its proof (features/pen-trace.ts, served as /traces/<slug>.json). Every sample carries the
// joint values it was traced at, so the machine is posed exactly as the proof posed it, and the
// ink is the proof's own pen-down points. Nothing here works the figure out again.
import { solvePose } from './kinematics.mjs'

export const DRAW_SPEEDS = [0.25, 0.5, 1, 2, 4, 8] // times the base speed: a whole figure in 12 s
const BASE_SECONDS = 12, HOLD = 2.5

const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((c) => c / l) }
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** The paper's axes at home: n up, u along the drawing's x, v = n × u. Same as pen-trace.ts. */
export function paperAxes(paper) {
  const n = unit(paper.normal || [0, 0, 1]), x = paper.x || [1, 0, 0], d = dot(x, n)
  const u = unit(x.map((c, i) => c - n[i] * d))
  const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]
  return { n, u, v }
}

/** Where drawing point (x, y) is on the paper at home, lifted `lift` mm, in machine coordinates. */
export function onPaper(paper, axes, x, y, lift = 0) {
  return [0, 1, 2].map((i) => paper.point[i] + x * axes.u[i] + y * axes.v[i] + lift * axes.n[i])
}

export function createDrawing(model, file) {
  const traces = (file?.traces || []).filter((t) => t.samples?.length > 1)
  if (!traces.length) return null
  const names = model.parts.map((p) => p.name)
  let index = 0, u = 0, hold = 0, speed = 2

  const api = {
    traces, paper: file.paper, pens: file.pens || [],
    get index() { return index },
    get trace() { return traces[index] },
    get speed() { return DRAW_SPEEDS[speed] },
    faster() { speed = Math.min(DRAW_SPEEDS.length - 1, speed + 1); return DRAW_SPEEDS[speed] },
    slower() { speed = Math.max(0, speed - 1); return DRAW_SPEEDS[speed] },
    pick(i) { index = ((i % traces.length) + traces.length) % traces.length; u = 0; hold = 0; return traces[index] },
    advance(dt) {
      const n = traces[index].samples.length
      if (u >= n - 1) { hold += dt; if (hold > HOLD) { u = 0; hold = 0 } return }
      u = Math.min(n - 1, u + (dt * (n - 1) * DRAW_SPEEDS[speed]) / BASE_SECONDS)
    },
    /** The machine posed between two samples, and how far along the drawing is (in samples). */
    frame() {
      const t = traces[index], k = Math.min(t.samples.length - 2, Math.floor(u)), f = u - k
      const values = {}
      t.joints.forEach((j, i) => { values[j] = t.values[k][i] + (t.values[k + 1][i] - t.values[k][i]) * f })
      const M = solvePose(model, values)
      const a = t.samples[k], b = t.samples[k + 1]
      return {
        parts: Object.fromEntries(names.map((n) => [n, { matrix: M.get(n), offset: [0, 0, 0], visible: true }])),
        upto: u,
        at: a[0] + (b[0] - a[0]) * f,
        end: t.samples.at(-1)[0],
        down: !!(f < 0.5 ? a[3] : b[3]),
        done: u >= t.samples.length - 1,
      }
    },
  }
  return api
}

/** Draws the trace on a 2D canvas up to `upto` samples: ink for pen-down, faint dashes for moves. */
export function paintTrace(canvas, trace, upto) {
  const dpr = window.devicePixelRatio || 1, W = canvas.clientWidth, H = canvas.clientHeight
  if (canvas.width !== W * dpr) { canvas.width = W * dpr; canvas.height = H * dpr }
  const g = canvas.getContext('2d')
  g.setTransform(dpr, 0, 0, dpr, 0, 0)
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, W, H)
  const s = trace.samples
  if (!trace._box) {
    const xs = s.map((p) => p[1]), ys = s.map((p) => p[2])
    trace._box = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  }
  const [x0, x1, y0, y1] = trace._box, pad = 12
  const k = Math.min(W - 2 * pad, H - 2 * pad) / Math.max(x1 - x0, y1 - y0, 1e-6)
  const ox = (W - (x1 - x0) * k) / 2, oy = (H - (y1 - y0) * k) / 2
  const X = (x) => ox + (x - x0) * k, Y = (y) => oy + (y1 - y) * k
  const last = Math.min(s.length - 1, Math.floor(upto))
  g.lineJoin = g.lineCap = 'round'
  // Moves with the pen up, faint and dashed.
  g.setLineDash([3, 3]); g.strokeStyle = '#c8c4ba'; g.lineWidth = 0.8; g.beginPath()
  for (let i = 1; i <= last; i++) if (!(s[i - 1][3] && s[i][3])) { g.moveTo(X(s[i - 1][1]), Y(s[i - 1][2])); g.lineTo(X(s[i][1]), Y(s[i][2])) }
  g.stroke(); g.setLineDash([])
  // Ink.
  g.strokeStyle = '#141414'; g.lineWidth = 1.2; g.beginPath()
  let pen = false
  for (let i = 0; i <= last; i++) {
    const p = s[i]
    if (p[3] && pen) g.lineTo(X(p[1]), Y(p[2])); else g.moveTo(X(p[1]), Y(p[2]))
    pen = !!p[3]
  }
  g.stroke()
  // The pen.
  const p = s[last]
  g.fillStyle = p[3] ? '#d33' : '#999'
  g.beginPath(); g.arc(X(p[1]), Y(p[2]), 3.5, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#777'; g.font = '11px ui-monospace, monospace'
  g.fillText(`${(x1 - x0).toFixed(1)} × ${(y1 - y0).toFixed(1)} mm`, 8, H - 8)
}
