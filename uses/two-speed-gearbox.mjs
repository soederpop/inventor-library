// Two-speed gearbox (rung 62). The lever slides a dog clutch on the output's key: left locks
// the 3 : 1 gear to the output, right the 1 : 1 gear, the middle neither. A shift between
// gears passes through neutral, as the lever's gate makes it.
const SHIFT = { low: 'shift-low', high: 'shift-high' }
const RUN = { low: 'low-run', high: 'high-run', neutral: 'neutral-run' }
const NAME = { low: 'low, 3 : 1', high: 'high, 1 : 1', neutral: 'neutral' }
const LEVER = ['rail', 'plunger']

function shift(s, p, to) {
  if (s.gear !== 'neutral') p.play([SHIFT[s.gear]], { only: LEVER, reverse: true, say: 'Lever back to neutral: the dogs leave the gear' })
  if (to !== 'neutral') p.play([SHIFT[to]], { only: LEVER, say: `Lever to ${to}: the dog clutch slides on its key and locks the ${to === 'low' ? '3 : 1' : '1 : 1'} gear to the output` })
  p.then(() => { s.gear = to })
}

export default {
  title: 'Drive the two-speed gearbox',
  home: { pose: 'neutral-run', set: {} },
  state: () => ({ gear: 'neutral', out: 0 }),
  howTo: [
    'Shift the lever: the dog clutch slides along the output\'s key and locks one of the two free gears to the output. The plunger clicks it into each position.',
    'Turn the crank. In low, three crank turns bring the output once round; in high, the output turns with the crank. In neutral, both gears spin free and the output stands.',
  ],
  status: (s, v) => [
    `Gear    ${NAME[s.gear]}`,
    `Crank   ${(v.input / 360).toFixed(2).padStart(7)} turns`,
    // Counted from the runs: the proof's engaged pose stands the output 18.4° off zero, where the dogs meet.
    `Output  ${s.out.toFixed(2).padStart(7)} turns, against the crank`,
  ],
  actions: [
    { id: 'low', label: () => 'Shift to low', show: (s) => s.gear !== 'low', run: (s, p) => shift(s, p, 'low') },
    { id: 'neutral', label: () => 'Shift to neutral', show: (s) => s.gear !== 'neutral', run: (s, p) => shift(s, p, 'neutral') },
    { id: 'high', label: () => 'Shift to high', show: (s) => s.gear !== 'high', run: (s, p) => shift(s, p, 'high') },
    {
      id: 'crank',
      label: (s) => (s.gear === 'high' ? 'Turn the crank twice' : 'Turn the crank three times'),
      run(s, p) {
        const say = { low: 'Three crank turns: the output goes once round', high: 'Two crank turns: the output goes twice round', neutral: 'Three crank turns: the gears spin free and the output stands' }[s.gear]
        // In neutral the proof holds the output at 0; leave it where the last gear left it.
        p.play([RUN[s.gear]], { only: s.gear === 'neutral' ? ['input'] : ['input', 'output'], seconds: 3, say })
        p.then(() => { s.out += { low: 1, high: 2, neutral: 0 }[s.gear] })
      },
    },
  ],
  sequenceLabel: 'Low, then high',
  sequence: [['low', (s) => s.gear === 'low'], ['crank'], ['high'], ['crank'], ['neutral']],
}
