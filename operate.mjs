// Hands-on mode for the stylus adders: type a number and the page works the machine as a person
// would, one dial at a time. A stylus drops into the hole beside the digit, turns the dial to the
// stop, and lifts out; carries ripple through the wheels as the lobes push them. Clear runs the
// machine's own clearing: each dial turned back from its zero hole, then the carry-only top wheel
// cleared by turning the dial below it one digit back across 0.
//
// The carry is one continuous function, F(x) = floor(x / 10) + g(x mod 10), where g rises from 0
// to 1 while the wheel passes from 9.4 to 10: the part of the 9-to-0 step where the lobe drives
// the next star. F is continuous and the same forwards and backwards, so a carry and a borrow are
// the same motion. Joint conventions are the motion test's: 36° a digit, units and hundreds
// counter-clockwise (+), tens and thousands clockwise (-); a stylus reads 0 at its stop.
import { solvePose } from './kinematics.mjs'

const STEPS_HOW = (places) => [
  'Start from 0. Press Clear to clear the machine the way a person would.',
  'To add a digit to one place, put the stylus in the hole beside that digit on the place\'s scale ring.',
  'Turn the dial until the stylus meets the stop tooth. That wheel moves on by the digit; a wheel that passes 9 to 0 pushes the next one on by 1.',
  `Units${places > 3 ? ' and hundreds' : ''} turn counter-clockwise, tens${places > 3 ? ' and thousands' : ''} clockwise: one wheel pushing the next turns it the other way.`,
  'Lift the stylus out after each input. A stylus left in a dial blocks a carry into it.',
  'Enter the other number the same way, one digit per place, in any order. Read the sum at the front of the wheels.',
  `To clear: stylus in each dial's zero hole (beside 9 minus its digit), turn back to the back of the stop. The last wheel has no dial: turn the dial below it one digit back across 0, then clear that dial again.`,
]

export const ADDERS = {
  'two-digit-adder': {
    places: [
      { name: 'units', wheel: 'units', stylus: 'stylus-u', dir: 1 },
      { name: 'tens', wheel: 'tens', stylus: 'stylus-t', dir: -1 },
      { name: 'hundreds', wheel: 'hundreds', dir: 1 },
    ],
    jumpers: ['jumper-u', 'jumper-t', 'jumper-h'],
  },
  'ripple-adder': {
    places: [
      { name: 'units', wheel: 'units', stylus: 'stylus-u', dir: 1 },
      { name: 'tens', wheel: 'tens', stylus: 'stylus-t', dir: -1 },
      { name: 'hundreds', wheel: 'hundreds', stylus: 'stylus-h', dir: 1 },
      { name: 'thousands', wheel: 'thousands', stylus: 'stylus-th', dir: -1 },
      { name: 'ten-thousands', wheel: 'tenthousands', dir: 1 },
    ],
    jumpers: ['jumper-u', 'jumper-t', 'jumper-h', 'jumper-th', 'jumper-tt'],
  },
}
for (const a of Object.values(ADDERS)) a.howTo = STEPS_HOW(a.places.length)

const JUMPER_REST = 0.7671 // the jumpers' seat angle in the motion tests
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
const g = (f) => (f < 9.4 ? 0 : smooth((f - 9.4) / 0.6))
const F = (x) => { const k = Math.floor(x / 10); return k + g(x - 10 * k) }

// Seconds for each part of one input.
const T_IN = 0.45, T_DIGIT = 0.32, T_HOLD = 0.35, T_OUT = 0.25

export function createOperator(model, slug) {
  const spec = ADDERS[slug]
  if (!spec) return null
  const names = model.parts.map((p) => p.name)
  const has = new Set((model.joints || []).map((j) => j.name))
  const dials = spec.places.filter((p) => p.stylus)
  const counts = spec.places.map(() => 0) // whole-digit position of each wheel, cumulative
  let queue = [], move = null, t = 0

  // Wheel positions while `move` turns place i from s by `amount` (a fraction through it).
  function positions() {
    const pos = counts.slice()
    if (!move) return pos
    const { i, from, to } = move
    const x = from + (to - from) * move.u
    pos[i] = x
    // The carry ripples up: each wheel moves by how far F of the wheel below it moved.
    for (let k = i + 1; k < pos.length; k++) {
      const below0 = counts[k - 1], below = pos[k - 1]
      const d = F(below) - F(below0)
      if (Math.abs(d) < 1e-9) break
      pos[k] = counts[k] + d
    }
    return pos
  }

  function startNext() {
    move = null
    while (queue.length && !move) {
      const op = queue.shift()
      const from = counts[op.i]
      if (op.kind === 'borrowIfTop') {
        // Only once the dials are clear do we know whether the top wheel shows 1.
        const top = counts[counts.length - 1]
        if (!(((Math.round(top) % 10) + 10) % 10)) continue
        queue.unshift({ kind: 'clear', i: op.i, label: `clear the ${spec.places[op.i].name} dial again` })
        move = { kind: 'borrow', i: op.i, from, to: from - 1, u: 0, t: 0, turn: T_DIGIT, label: `turn the ${spec.places[op.i].name} dial one digit back across 0` }
        continue
      }
      const to = op.kind === 'add' ? from + op.digits : op.kind === 'borrow' ? from - 1 : from - (((Math.round(from) % 10) + 10) % 10)
      if (to === from && op.kind !== 'add') continue
      move = { ...op, from, to, u: 0, t: 0, turn: Math.max(1, Math.abs(to - from)) * T_DIGIT }
    }
  }

  function finish() {
    const pos = positions()
    for (let k = 0; k < counts.length; k++) counts[k] = Math.round(pos[k])
    startNext()
  }

  const reading = (pos) => pos.map((p) => (((Math.round(p) % 10) + 10) % 10)).reverse().join('')

  return {
    spec,
    /** Queue the inputs that add n: one digit per dial, units first, as a person would. */
    add(n) {
      const digits = String(Math.max(0, Math.floor(n))).split('').reverse().map(Number)
      if (digits.length > dials.length) return `This machine has ${dials.length} dials: at most ${'9'.repeat(dials.length)}`
      digits.forEach((d, i) => { if (d) queue.push({ kind: 'add', i, digits: d, label: `${d} on the ${spec.places[i].name} dial` }) })
      if (!move) startNext()
      return null
    },
    /** Queue the machine's clearing: each dial back to 0, then the top wheel by a borrow. */
    clear() {
      queue = []
      const top = spec.places.length - 1, below = top - 1
      dials.forEach((p, i) => queue.push({ kind: 'clear', i, label: `clear the ${p.name} dial from its zero hole` }))
      queue.push({ kind: 'borrowIfTop', i: below })
      if (!move) startNext()
    },
    busy() { return !!move || queue.length > 0 },
    advance(dt) {
      if (!move) return
      move.t += dt
      const { t } = move
      if (t < T_IN) move.u = 0
      else if (t < T_IN + move.turn) move.u = smooth((t - T_IN) / move.turn)
      else move.u = 1
      if (t >= T_IN + move.turn + T_HOLD + T_OUT) finish()
    },
    frame() {
      const pos = positions()
      const v = {}
      spec.places.forEach((p, k) => { v[p.wheel] = p.dir * 36 * pos[k] })
      for (const j of spec.jumpers) v[j] = JUMPER_REST
      const hidden = new Set()
      for (const [k, p] of spec.places.entries()) {
        if (!p.stylus) continue
        const active = move && move.i === k
        if (!active) { v[p.stylus] = 0; hidden.add(p.stylus); continue }
        const x = pos[k]
        // Adding: the stylus rides the dial to the stop (0). Clearing: it rides to the stop's back face.
        v[p.stylus] = move.kind === 'add' ? p.dir * 36 * (x - move.to) : p.dir * 36 * (x - move.to + 1)
        // Lifted in and out: shown only while it is in the dial.
        if (move.t > T_IN + move.turn + T_HOLD) hidden.add(p.stylus)
      }
      for (const k of Object.keys(v)) if (!has.has(k)) delete v[k]
      const M = solvePose(model, v)
      // The stylus parts are named after their joints' moving parts in the motion test.
      const stylusPart = Object.fromEntries((model.joints || []).filter((j) => hidden.has(j.name)).map((j) => [j.b.part, true]))
      return {
        parts: Object.fromEntries(names.map((n) => [n, { matrix: M.get(n), offset: [0, 0, 0], visible: !stylusPart[n] }])),
        reading: reading(pos),
        doing: move?.label || null,
        queued: queue.length,
      }
    },
  }
}
