// Keycard lock (rung 52). A punched 6-bit card goes under six needles. Pressing the handle
// drops the needles: a needle over a hole falls 7.9 mm, over card it stops at 1.9 mm. The code
// frame draws (3.65 mm, unlocked) only when every needle matches 101101: through at 1, 3, 4, 6
// and held at 2, 5. Any other card, or none, leaves a needle in the frame's way.
const READ = ['press', 'needle-', 'draw']
const WRONG = [
  ['101100', 'one bit off: needle 6 held by card'],
  ['111111', 'all holes: needles 2 and 5 fall too far'],
  ['000000', 'no holes: needles 1, 3, 4, 6 stay up'],
]

export default {
  title: 'Use the keycard',
  home: { pose: 'idle-handle-up', set: {} },
  state: () => ({ card: true, pressed: false }),
  howTo: [
    'Card 101101 in the slot, press the handle: the needles fall through its holes and the code frame draws. Unlocked.',
    'Lift the handle: the frame goes back and the needles lift clear.',
    'Any other card, or no card, leaves a needle in the frame\'s way and the frame stays.',
  ],
  status(s, v) {
    const bits = [1, 2, 3, 4, 5, 6].map((n) => (v[`needle-${n}`] > 5 ? '1' : v[`needle-${n}`] > 1 ? '0' : '·')).join('')
    return [
      `Card     ${s.card ? '101101 in' : 'out'}`,
      `Needles  ${bits}`,
      `Frame    ${v.draw > 3 ? 'drawn   unlocked' : 'home    locked'}  ${v.draw.toFixed(2).padStart(5)} mm`,
    ]
  },
  actions: [
    {
      id: 'press',
      label: (s) => (s.pressed ? 'Lift the handle' : 'Press the handle'),
      run(s, p) {
        if (s.pressed) {
          p.play(['draw-101101'], { only: ['draw'], reverse: true, say: 'Frame back' })
          p.play(['press-101101'], { only: READ, reverse: true, say: 'Handle up: the needles lift clear' })
          return p.then(() => { s.pressed = false })
        }
        if (!s.card) return p.attempt('read-none', { only: READ, glow: ['needle-2', 'needle-5'], say: 'No card: needles 2 and 5 fall too far and block the frame' })
        p.play(['press-101101'], { only: READ, say: 'Handle down: needles 1, 3, 4, 6 fall through the holes; 2 and 5 rest on card' })
        p.play(['draw-101101'], { only: ['draw'], say: 'Every needle matches 101101: the code frame draws 3.65 mm. Unlocked' })
        p.then(() => { s.pressed = true })
      },
    },
    {
      id: 'card',
      label: (s) => (s.card ? 'Pull the card out' : 'Put the card in'),
      run(s, p) {
        if (s.pressed) return p.refuse('Lift the handle first: the needles hold the card.', ['needle-1'])
        p.play(['card-out'], { only: ['card'], reverse: s.card ? false : true, say: s.card ? 'Card drawn out of the slot' : 'Card 101101 slid into the slot' })
        p.then(() => { s.card = !s.card })
      },
    },
    ...WRONG.map(([code, why]) => ({
      id: code,
      label: () => `Try card ${code}`,
      run(s, p) {
        if (s.pressed) return p.refuse('Lift the handle first.')
        const pose = `read-${code}`
        p.pose(pose, { only: ['card', `card-${code}`], say: `Card ${code} in the slot` })
        p.attempt(pose, { only: READ, glow: ['draw'], say: `Card ${code}, ${why}: the frame stays put` })
        p.pose(null, { set: { [`card-${code}`]: 0, card: s.card ? 60 : 0 } })
      },
    })),
  ],
  sequenceLabel: 'Card in, press, open',
  sequence: [['card', (s) => s.card], ['press', (s) => s.pressed]],
}
