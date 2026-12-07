// Changeable combination lock (rung 35). Each wheel is a splined hub inside a gate ring.
// With the lock open, the change key goes in, pushes the spline dogs out, and the rings stay
// put while the hubs turn: dialling the new combination then sets the gates. Key out, the dogs
// lock the rings in their new places. Proof: 12·27·5 changed to 33·8·19, and the old one fails.
const MOVES = ['dial', 'wheel-', 'lever']
const parts = (combo, n) => Array.from({ length: n }, (_, i) => `dial-${combo}-part-${i + 1}`)
const SET = [1, 2, 3, 4, 5, 6, 7].map((n) => `set-33-8-19-part-${n}`)

export default {
  title: 'Dial and change it',
  home: { pose: 'dial-12-27-5-part-1', set: { bolt: 0, key: 0 } },
  state: () => ({ combo: '12·27·5', open: false }),
  howTo: [
    'Dial right, left, right (3, 2, 1 turns), back to the drop, on to pull the bolt.',
    'To change it: open the lock, push the change key in, turn the dial on so the bolt rests on the key, then on again to lift the lever.',
    'Dial the new combination with the key in: the hubs turn inside the gate rings and carry the gates to the new numbers.',
    'Pull the key: the dogs lock the rings. The new combination opens it; the old one leaves the lever on the rims.',
    'Locked, the change key stops at 11 mm.',
  ],
  status: (s, v) => [
    `Set to  ${s.combo}`,
    `Lever   ${v.lever < 2 ? 'in the gates' : 'on the rims '}  ${v.lever.toFixed(1).padStart(5)}°`,
    `Bolt    ${s.open ? 'drawn   open' : 'thrown  locked'}  ${v.bolt.toFixed(1).padStart(5)} mm`,
    `Key     ${v.key > 1 ? `in ${v.key.toFixed(0)} mm` : 'out'}`,
  ],
  actions: [
    {
      id: 'dial-12',
      label: (s) => (s.combo === '12·27·5' ? 'Dial 12 · 27 · 5' : 'Dial the old 12 · 27 · 5'),
      run(s, p) {
        if (s.open) return p.refuse('Already open. Reset locks it: the proof has no relock move for this lock.')
        parts('12-27-5', 7).forEach((d, i) => p.play([d], { only: MOVES, say: `Dialling 12 · 27 · 5: move ${i + 1} of 7` }))
        if (s.combo !== '12·27·5') return p.play(['old-12-27-5-stays-shut'], { only: MOVES, say: 'The old combination: the gates are elsewhere now, the lever stays on the rims' })
        p.play(['drop-12-27-5'], { only: MOVES, say: 'Back to the drop: the lever falls into the gates' })
        p.play(['pull-12-27-5'], { only: [...MOVES, 'bolt'], say: 'On a little: the lever pulls the bolt' })
        p.then(() => { s.open = true })
      },
    },
    {
      id: 'dial-33',
      label: () => 'Dial 33 · 8 · 19',
      show: (s) => s.combo === '33·8·19',
      run(s, p) {
        if (s.open) return p.refuse('Already open. Reset locks it.')
        parts('33-8-19', 7).forEach((d, i) => p.play([d], { only: MOVES, say: `Dialling 33 · 8 · 19: move ${i + 1} of 7` }))
        p.play(['drop-33-8-19'], { only: MOVES, say: 'Back to the drop: the lever falls into the new gates' })
        p.play(['pull-33-8-19'], { only: [...MOVES, 'bolt'], say: 'On a little: the lever pulls the bolt. The new combination works' })
        p.then(() => { s.open = true })
      },
    },
    {
      id: 'change',
      label: () => 'Change it to 33 · 8 · 19',
      show: (s) => s.combo === '12·27·5',
      run(s, p) {
        if (!s.open) return p.attempt('key-blocked-scrambled', { only: ['key'], glow: ['key'], say: 'Locked: the change key stops at 11 mm. Open the lock first' })
        p.pose('key-in-lock-open', { only: ['key'], say: 'Change key pushed in 17 mm' })
        p.play(['throw-bolt-onto-key'], { only: [...MOVES, 'bolt'], say: 'Dial turned on: the bolt comes back to rest on the key' })
        p.play(['lift-lever-key-home'], { only: [...MOVES, 'bolt', 'key'], say: 'On again: the lever lifts and the key goes home, pushing the dogs out' })
        SET.forEach((d, i) => p.play([d], { only: [...MOVES, 'set-', 'dog-'], say: `Setting 33 · 8 · 19: the hubs turn inside the rings, move ${i + 1} of 7` }))
        p.play(['key-out-33-8-19'], { only: ['set-', 'dog-', 'key'], say: 'Key out: the dogs drop and lock the rings at 33 · 8 · 19' })
        // The proof's next drive starts with the bolt fully thrown.
        p.pose(null, { set: { bolt: 0 }, seconds: 0.4, say: 'Key out: the bolt springs fully home' })
        p.then(() => { s.combo = '33·8·19'; s.open = false })
      },
    },
  ],
  sequenceLabel: 'Open, change, open again',
  sequence: [
    ['dial-12', (s) => s.open || s.combo !== '12·27·5'], ['change', (s) => s.combo !== '12·27·5'],
    ['dial-12', (s) => s.open], ['dial-33', (s) => s.open],
  ],
}
