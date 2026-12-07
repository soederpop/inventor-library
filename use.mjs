// Hands-on mode for machines a person works with their hands: locks, chests, drawers, readers.
// Each machine has a spec in public/uses/<slug>.mjs with one button per thing a person does
// (press the drawer, turn the key, lift the lid). A button plays the motion proof's own drives
// (docs/inventions/<slug>.test.json, with contact-solved followers filled in from
// <slug>.solved.json by the catalog), so every move shown is a move the proof measured.
//
// The player keeps every joint's value between actions. A drive keys the whole machine in the
// pose the proof assumed, so an action applies only the joints it names (`only`: exact names,
// or prefixes ending in '-'), and the rest keep the state the person left them in.
//
// Where the player makes up motion, it says so here:
// - Blends: when a drive starts away from where a joint is now, the joint eases there first
//   (0.35 s, up to 1.2 s for a long way). A revolute joint is first moved by whole turns to the
//   nearest start, so a dial at 438° and a drive that starts at 78° do not spin back a turn.
// - pose() and attempt() ease straight between the proof's still poses. attempt() goes to the
//   pose the proof measured a blocked move at (a lid under a pull, a bolt pushed by hand), holds,
//   and comes back.
//
// Spec shape: { title, howTo: [..], home: { pose, set }, state(), status(state, values) -> lines,
//   actions: [{ id, label(state), run(state, planner), show?(state) }],
//   sequence?: [[actionId, skip(state)]], sequenceLabel? }
// Planner: play(names, { only, reverse, seconds, say }), pose(name, { only, set, seconds, say }),
//   attempt(name, { only, set, glow, say, seconds }), then(fn), refuse(say, glow),
//   replay(simScenario, { only, slow, say }) plays a physics-sim trace from where the machine stands.
import { solvePose, interp } from './kinematics.mjs'
import puzzleChest from './uses/puzzle-chest.mjs'
import springPadlock from './uses/spring-padlock.mjs'
import pushLatchDrawer from './uses/push-latch-drawer.mjs'
import leverLock from './uses/lever-lock.mjs'
import timeDelayLock from './uses/time-delay-lock.mjs'
import sequentialPuzzleBox from './uses/sequential-puzzle-box.mjs'
import pinTumblerLock from './uses/pin-tumbler-lock.mjs'
import combinationLock from './uses/combination-lock.mjs'
import changeableCombination from './uses/changeable-combination.mjs'
import keycardLock from './uses/keycard-lock.mjs'
import cardReader from './uses/card-reader.mjs'
import cardChainAdvance from './uses/card-chain-advance.mjs'
import planetaryGearbox from './uses/planetary-gearbox.mjs'
import twoStagePlanetary from './uses/two-stage-planetary.mjs'
import cycloidalDrive from './uses/cycloidal-drive.mjs'
import freewheel from './uses/freewheel.mjs'
import slipClutch from './uses/slip-clutch.mjs'
import twoSpeedGearbox from './uses/two-speed-gearbox.mjs'
import handWinch from './uses/hand-winch.mjs'

export const USES = {
  'puzzle-chest': puzzleChest,
  'spring-padlock': springPadlock,
  'push-latch-drawer': pushLatchDrawer,
  'lever-lock': leverLock,
  'time-delay-lock': timeDelayLock,
  'sequential-puzzle-box': sequentialPuzzleBox,
  'pin-tumbler-lock': pinTumblerLock,
  'combination-lock': combinationLock,
  'changeable-combination': changeableCombination,
  'keycard-lock': keycardLock,
  'card-reader': cardReader,
  'card-chain-advance': cardChainAdvance,
  'planetary-gearbox': planetaryGearbox,
  'two-stage-planetary': twoStagePlanetary,
  'cycloidal-drive': cycloidalDrive,
  freewheel,
  'slip-clutch': slipClutch,
  'two-speed-gearbox': twoSpeedGearbox,
  'hand-winch': handWinch,
}

const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
const BLEND = 0.35

/**
 * A hands-on player for one machine.
 * @param model - /api/inventions/:slug detail (parts, joints, couplings, drives)
 * @param slug - the invention slug; null when this machine has no hands-on spec
 */
export function createUser(model, slug) {
  const spec = USES[slug]
  if (!spec) return null
  const drives = Object.fromEntries((model.drives || []).map((d) => [d.name, d]))
  const byJoint = Object.fromEntries((model.joints || []).map((j) => [j.name, j]))
  const names = model.parts.map((p) => p.name)
  const has = new Set(Object.keys(byJoint))
  // A name in a glow list may be a part or a joint; a joint glows its moving part.
  const partOf = (n) => (names.includes(n) ? n : byJoint[n]?.b.part) || null
  const match = (only, joint) => !only || only.some((p) => (p.endsWith('-') ? joint.startsWith(p) : joint === p))
  const turns = (joint, v0, v) => (byJoint[joint]?.type === 'revolute' ? v + 360 * Math.round((v0 - v) / 360) : v)

  let vals = {}, state, queue = [], seg = null, glow = [], said = '', missing = []

  // A still pose's values for the joints `only` names, plus `set`.
  function poseValues(name, only, set) {
    const out = {}
    if (name) {
      const d = drives[name]
      if (!d) missing.push(name)
      for (const k of d?.keys || []) if (k.points && has.has(k.joint) && match(only, k.joint)) out[k.joint] = k.points[0][1]
    }
    return Object.assign(out, set)
  }

  function reset() {
    vals = poseValues(spec.home.pose, null, spec.home.set)
    state = spec.state()
    queue = []; seg = null; glow = []; said = ''
  }

  const planner = {
    play(list, opts = {}) {
      for (const name of opts.reverse ? list.slice().reverse() : list) queue.push({ kind: 'drive', name, ...opts })
    },
    pose(name, opts = {}) { queue.push({ kind: 'pose', name, ...opts }) },
    attempt(name, opts = {}) { queue.push({ kind: 'attempt', name, ...opts }) },
    then(fn) { queue.push({ kind: 'then', fn }) },
    refuse(say, glowParts = []) { queue.push({ kind: 'refuse', say, glow: glowParts }) },
    replay(name, opts = {}) { queue.push({ kind: 'sim', name, ...opts }) },
  }

  // A physics-sim scenario's trace, played as change from its first frame on top of where each
  // joint stands now: the sim starts in its own pose, and what it proved is the motion.
  function simTracks(q) {
    const sc = (model.sim?.scenarios || []).find((s) => s.name === q.name)
    if (!sc?.trace?.length) { missing.push(q.name); return null }
    const tr = sc.trace, end = tr.at(-1).t || 1
    const at = (j, t) => {
      let i = 1
      while (i < tr.length - 1 && tr[i].t < t) i++
      const a = tr[i - 1], b = tr[i], u = b.t > a.t ? Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))) : 1
      return a[j] + (b[j] - a[j]) * u
    }
    const tracks = Object.keys(tr[0]).filter((j) => j !== 't' && has.has(j) && match(q.only, j)).map((j) => {
      const v0 = vals[j] ?? 0
      return { joint: j, at: (u) => v0 + at(j, u * end) - tr[0][j] }
    })
    return { ...q, t: 0, dur: end * (q.slow || 1), tracks }
  }

  // Turn a queued step into timed tracks.
  function start(q) {
    if (q.kind === 'then') { q.fn(); return null }
    if (q.kind === 'refuse') return { ...q, t: 0, dur: 1.6, tracks: [] }
    if (q.kind === 'sim') return simTracks(q)
    if (q.kind === 'pose' || q.kind === 'attempt') {
      const target = poseValues(q.name, q.only, q.set)
      const there = q.kind === 'attempt'
        // Up to the stop, hold there, and back.
        ? (u) => (u < 0.4 ? smooth(u / 0.4) : u < 0.7 ? 1 : 1 - smooth((u - 0.7) / 0.3))
        : smooth
      const tracks = Object.entries(target).filter(([j]) => has.has(j)).map(([j, v]) => {
        const v0 = vals[j] ?? 0, v1 = turns(j, v0, v)
        return { joint: j, at: (u) => v0 + (v1 - v0) * there(u) }
      })
      return { ...q, t: 0, dur: q.seconds || (q.kind === 'attempt' ? 2.4 : 1.2), tracks }
    }
    const d = drives[q.name]
    if (!d) { missing.push(q.name); return null }
    const steps = d.steps || Math.max(1, ...d.keys.flatMap((k) => (k.points || []).map((p) => p[0])))
    const tracks = []
    let blend = 0
    for (const k of d.keys) {
      if (!k.points || !has.has(k.joint) || !match(q.only, k.joint)) continue
      const v0 = vals[k.joint] ?? 0
      const raw = (u) => interp(k.points, (q.reverse ? 1 - u : u) * steps)
      // carry: { joint: period } runs the drive on from where the joint is, by whole periods.
      // A great wheel the click lets stand while the spring is wound keeps its angle, and the
      // period (one escape tooth, through the train) keeps the escapement in phase.
      const period = q.carry?.[k.joint]
      const shift = period ? period * Math.round((v0 - raw(0)) / period) : turns(k.joint, v0, raw(0)) - raw(0)
      const first = raw(0) + shift
      if (Math.abs(first - v0) > 0.05) blend = Math.max(blend, Math.abs(first - v0) / (byJoint[k.joint].type === 'revolute' ? 360 : 20))
      tracks.push({ joint: k.joint, from: v0, first, at: (u) => raw(u) + shift })
    }
    const dur = q.seconds || Math.min(3, Math.max(0.8, steps * 0.04))
    return { ...q, t: 0, dur, tracks, lead: blend ? Math.max(BLEND, Math.min(1.2, blend)) : 0 }
  }

  function next() {
    seg = null
    while (queue.length && !seg) {
      const q = queue.shift()
      seg = start(q)
      // A refusal's glow stays up until the next move, so it reads on a still frame.
      if (seg) { said = seg.say || said; glow = seg.glow || (seg.kind === 'drive' || seg.kind === 'pose' ? [] : glow) }
    }
  }

  function apply(s, done) {
    const lead = s.lead || 0
    for (const tr of s.tracks) {
      if (s.t < lead && tr.first !== undefined) vals[tr.joint] = tr.from + (tr.first - tr.from) * smooth(s.t / lead)
      else vals[tr.joint] = tr.at(done ? 1 : Math.min(1, (s.t - lead) / s.dur))
    }
  }

  function withCouplings(v) {
    const out = { ...v }
    const cs = model.couplings || []
    for (let n = 0; n < cs.length; n++) for (const c of cs) if (out[c.a] !== undefined) out[c.b] = c.ratio * out[c.a]
    return out
  }

  const busy = () => !!seg || queue.length > 0
  reset()

  return {
    spec,
    state: () => state,
    values: () => withCouplings(vals),
    /** The buttons to show now: label, and whether a press does anything yet. */
    actions() {
      return spec.actions.filter((a) => !a.show || a.show(state)).map((a) => ({ id: a.id, label: a.label(state), enabled: !busy() }))
    },
    /** Do one thing by hand. Returns an error message when the machine is busy. */
    do(id) {
      if (busy()) return 'Wait for the last move to finish'
      const a = spec.actions.find((x) => x.id === id)
      if (!a) return `No action ${id}`
      glow = []
      a.run(state, planner)
      next()
      return null
    },
    /** The spec's whole sequence from where the machine stands; steps already done are skipped. */
    runAll() {
      if (busy()) return 'Wait for the last move to finish'
      if (!spec.sequence) return 'No sequence for this machine'
      // Each step plans against the state the one before leaves, so plan them as they come.
      const steps = spec.sequence.slice()
      const step = () => {
        while (steps.length) {
          const [id, skip] = steps.shift()
          if (skip?.(state)) continue
          spec.actions.find((x) => x.id === id).run(state, planner)
          queue.push({ kind: 'then', fn: step })
          return
        }
      }
      glow = []
      step(); next()
      return null
    },
    reset,
    busy,
    advance(dt) {
      if (!seg) return
      seg.t += dt
      const end = (seg.lead || 0) + seg.dur
      if (seg.t >= end) { apply(seg, true); next() } else apply(seg, false)
    },
    frame() {
      const v = withCouplings(vals)
      const M = solvePose(model, v)
      return {
        parts: Object.fromEntries(names.map((n) => [n, { matrix: M.get(n), offset: [0, 0, 0], visible: true }])),
        status: spec.status(state, v),
        doing: said,
        glow: glow.map(partOf).filter(Boolean),
        missing: [...new Set(missing)],
      }
    },
  }
}
