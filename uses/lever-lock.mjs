// Lever lock (rung 38). Three levers with gates of different depths sit on the bolt's stump.
// One turn of the key cut 5-3-7 lifts each lever exactly to its gate and moves the bolt 12 mm.
// A key cut wrong lifts a lever too little or too much, and its stump stops the bolt.
const WRONG = [
  ['key-lever-3-low', 'lock-lever-lift7', 'Key cut 5-3-5', 'lever 3 lifted short'],
  ['key-lever-1-high', 'lock-lever-lift5', 'Key cut 7-3-7', 'lever 1 lifted too far'],
]

export default {
  title: 'Turn the key',
  home: { pose: 'hold-thrown', set: { bolt: 12.1 } },
  state: () => ({ locked: true }),
  howTo: [
    'Key 5-3-7: one turn lifts the three levers to their gates and moves the bolt 12 mm.',
    'Turn it the other way to throw the bolt again.',
    'Push the bolt by hand and the lever stumps hold it.',
    'A wrong key lifts one lever short or too far: the bolt stops at 0.3 mm. The proof tries wrong keys from unlocked, throwing the bolt.',
  ],
  status: (s, v) => [
    `Bolt     ${s.locked ? 'thrown    locked' : 'withdrawn open'}  ${v.bolt.toFixed(1).padStart(5)} mm`,
    `Levers   ${['lever-1', 'lever-2', 'lever-3'].map((j) => v[j].toFixed(1).padStart(5)).join(' ')}°`,
  ],
  actions: [
    {
      id: 'turn',
      label: (s) => (s.locked ? 'Turn the key to open' : 'Turn the key to lock'),
      run(s, p) {
        if (s.locked) p.play(['withdraw'], { only: ['key', 'bolt', 'lever-'], say: 'One turn: the bit lifts each lever to its gate and draws the bolt 12 mm' })
        else p.play(['throw'], { only: ['key', 'bolt', 'lever-'], say: 'One turn back: the bit throws the bolt 12 mm' })
        p.then(() => { s.locked = !s.locked })
      },
    },
    {
      id: 'push',
      label: () => 'Push the bolt by hand',
      run(s, p) {
        p.attempt(s.locked ? 'hold-thrown' : 'hold-home', { only: ['bolt'], glow: ['lock-lever-lift5', 'lock-lever-lift3', 'lock-lever-lift7'], say: 'The bolt moves 0.4 mm and the lever stumps hold it' })
      },
    },
    ...WRONG.map(([pose, lever, name, why]) => ({
      id: pose,
      label: () => `Try the ${name.toLowerCase()}`,
      run(s, p) {
        if (s.locked) return p.refuse('The proof tries wrong keys from unlocked. Turn the key to open first.')
        p.attempt(pose, { only: ['bolt', 'lever-'], glow: [lever], say: `${name}: ${why}, its stump stops the bolt at 0.3 mm` })
      },
    })),
  ],
}
