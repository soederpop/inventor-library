// Time-delay lock (rung 39). Winding the lever winds a spring and sets a block against the
// bolt. An escapement lets the spring down over about 24 s; then the block drops and the knob
// can draw the bolt.
// The click lets the great wheel stand while the spring winds, so each run carries on from
// where the last one left it: one escape tooth (24°) is 24 / 80.64° of the great wheel.
const CARRY = { great: 24 / 80.64 }

export default {
  title: 'Wind and wait',
  home: { pose: 'wind', set: { wind: 0, block: 0, great: 0, anchor: 0, bolt: 0 } },
  state: () => ({ timer: 'idle', wound: false, drawn: false }),
  howTo: [
    'Wind the lever 90°: the spring winds and the block sets against the bolt.',
    'The escapement lets the spring down. The great wheel takes about 24 s on the bench (8 s here).',
    'While it runs, the knob moves the bolt 0.2 mm and the block holds it.',
    'When it has run down the block is clear, and the knob draws the bolt 12 mm.',
    'Known gap: the block is free at rest, so the knob also draws an unwound lock. Fix: Rev B.',
  ],
  status: (s, v) => [
    `Timer  ${s.timer === 'running' ? 'running' : s.wound ? 'run down' : 'not wound'}`,
    `Block  ${v.block.toFixed(1).padStart(6)}°`,
    `Bolt   ${s.drawn ? 'drawn   open' : 'thrown  locked'}  ${v.bolt.toFixed(1).padStart(6)} mm`,
  ],
  actions: [
    {
      id: 'wind',
      label: () => 'Wind the timer',
      run(s, p) {
        if (s.drawn) return p.refuse('Push the knob in first: the block sets against a thrown bolt.')
        if (s.timer === 'running') return p.refuse('The timer is still running.')
        p.play(['wind'], { say: 'Wind lever turned 90°: spring wound, block set against the bolt' })
        p.then(() => { s.timer = 'running'; s.wound = true })
        p.play(['run'], { carry: CARRY, seconds: 8, say: 'Timer running: the escapement lets the great wheel back (24 s on the bench, 8 s here)' })
        p.then(() => { s.timer = 'idle' })
      },
    },
    {
      // Buttons wait while a move plays, so the early pull is its own action: wind, pull, wait.
      id: 'early',
      label: () => 'Wind, then pull too early',
      run(s, p) {
        if (s.drawn) return p.refuse('Push the knob in first: the block sets against a thrown bolt.')
        p.play(['wind'], { say: 'Wind lever turned 90°: spring wound, block set against the bolt' })
        p.then(() => { s.timer = 'running'; s.wound = true })
        p.attempt(null, { set: { bolt: -0.35 }, glow: ['block'], say: 'Pulled while the timer runs: the bolt moves 0.35 mm and the block holds it' })
        p.play(['run'], { carry: CARRY, seconds: 8, say: 'Timer running: the escapement lets the great wheel back (24 s on the bench, 8 s here)' })
        p.then(() => { s.timer = 'idle' })
      },
    },
    {
      id: 'knob',
      label: (s) => (s.drawn ? 'Push the knob in' : 'Pull the knob'),
      run(s, p) {
        if (s.timer === 'running') return p.refuse('The block still holds the bolt. Wait for the timer to run down.', ['block'])
        if (s.drawn) p.play(['draw'], { reverse: true, say: 'Knob pushed in: the rack throws the bolt' })
        else p.play(['draw'], { say: s.wound ? 'Timer run down, block clear: the knob draws the bolt 12 mm' : 'Drawn without winding. Known gap: the block is free at rest (fix: Rev B)' })
        p.then(() => { s.drawn = !s.drawn; if (!s.drawn) s.wound = false })
      },
    },
  ],
  sequenceLabel: 'Wind, wait, open',
  sequence: [['wind', (s) => s.wound || s.drawn], ['knob', (s) => s.drawn]],
}
