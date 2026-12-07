// Combination lock (rung 34). Three gate wheels on one dial, combination 12·27·5. Dialled
// right, the gates line up under the fence lever; back at the drop the lever falls in, and on a
// little further it pulls the bolt. Off by 2 on any wheel, the lever rides on the wheel rims.
const DIAL = [1, 2, 3, 4, 5].map((n) => `dial-12-27-5-part-${n}`)
const MOVES = ['dial', 'wheel-', 'lever']
const OFF = [
  ['off-12-25-5', '12 · 25 · 5', 'the middle wheel'],
  ['off-14-27-5', '14 · 27 · 5', 'the first wheel'],
]

export default {
  title: 'Dial the combination',
  home: { pose: 'dial-12-27-5-part-1', set: { bolt: 0 } },
  state: () => ({ open: false }),
  howTo: [
    'Right, left, right to 12 · 27 · 5: each turn picks up one more wheel and sets its gate.',
    'Turn back to the drop: the fence lever falls into the three gates.',
    'On a little further: the lever pulls the bolt 5.7 mm.',
    'Off by 2 on one wheel, the lever rides on that rim and the bolt stays.',
    'The proof has no relock move for this lock: Reset locks it.',
  ],
  status: (s, v) => [
    `Lever  ${v.lever < 2 ? 'in the gates' : 'on the rims '}  ${v.lever.toFixed(1).padStart(5)}°`,
    `Bolt   ${s.open ? 'drawn   open' : 'thrown  locked'}  ${v.bolt.toFixed(1).padStart(5)} mm`,
  ],
  actions: [
    {
      id: 'dial',
      label: () => 'Dial 12 · 27 · 5',
      run(s, p) {
        if (s.open) return p.refuse('Already open. Reset locks it: the proof has no relock move for this lock.')
        DIAL.forEach((d, i) => p.play([d], { only: MOVES, say: `Dialling 12 · 27 · 5: move ${i + 1} of 5` }))
        p.play(['drop-into-gates'], { only: MOVES, say: 'Back to the drop: the lever falls into the three gates' })
        p.play(['pull-bolt'], { only: [...MOVES, 'bolt'], say: 'On a little: the lever pulls the bolt 5.7 mm' })
        p.then(() => { s.open = true })
      },
    },
    ...OFF.map(([drive, combo, wheel]) => ({
      id: drive,
      label: () => `Try ${combo}`,
      run(s, p) {
        if (s.open) return p.refuse('Already open. Reset first.')
        p.pose(drive, { only: MOVES, say: `Wheels set to ${combo}, where the proof starts this try` })
        p.play([drive], { only: MOVES, say: `${combo}: ${wheel}'s gate is off, the lever rides on its rim and the bolt stays` })
      },
    })),
    {
      id: 'overshoot',
      label: () => 'Dial it, then overshoot left',
      run(s, p) {
        if (s.open) return p.refuse('Already open. Reset first.')
        DIAL.forEach((d, i) => p.play([d], { only: MOVES, say: `Dialling 12 · 27 · 5: move ${i + 1} of 5` }))
        p.play(['wrong-way-last-left'], { only: MOVES, say: 'Turned on left instead of back: the dial picks the wheels up again and scrambles them' })
      },
    },
  ],
  sequenceLabel: 'Dial it and open',
  sequence: [['dial', (s) => s.open]],
}
