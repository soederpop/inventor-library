// Card reader (rung 50). Four copies of the reader, one card each (11111, 00000, 10110,
// 01001), driven together. Dropping the bail lets five needles fall on the card: through a hole
// to 7.7 mm (1), on card at 1.7 mm (0). Lifting the bail draws every needle clear so the card
// can move.
const COPIES = ['p11111', 'p00000', 'p10110', 'p01001']
const RELEASE = ['release-1', 'release-2', 'release-3']
const RETRACT = ['retract-1', 'retract-2', 'retract-3']
const NEEDLES = [1, 2, 3, 4, 5]

export default {
  title: 'Read the cards',
  home: { pose: 'read-all-patterns', set: {} },
  state: () => ({ reading: true, cardsOut: false }),
  howTo: [
    'Lift the bail: the lever turns 180° and draws all five needles clear of the card.',
    'With the needles clear, the cards can be drawn out and fed in.',
    'Drop the bail: each needle falls through a hole (1) or rests on the card (0). Each reader shows its card\'s pattern.',
  ],
  status: (s, v) => [
    ...COPIES.map((c) => {
      const read = NEEDLES.map((n) => { const q = v[`${c}-q${n}`]; return q > 5 ? '1' : q > 1 ? '0' : '·' }).join('')
      return `Card ${c.slice(1)}  reads ${read}${read === c.slice(1) ? '  ✓' : ''}`
    }),
    `Cards  ${s.cardsOut ? 'drawn out' : 'in place'}`,
  ],
  actions: [
    {
      id: 'bail',
      label: (s) => (s.reading ? 'Lift the bail' : 'Drop the bail and read'),
      run(s, p) {
        if (s.reading) { p.play(RETRACT, { say: 'Bail lifted: every needle drawn clear of its card' }); return p.then(() => { s.reading = false }) }
        if (s.cardsOut) return p.refuse('Feed the cards in first: the proof reads with the cards in place.')
        p.play(RELEASE, { say: 'Bail dropped: each needle falls through a hole or rests on the card' })
        p.then(() => { s.reading = true })
      },
    },
    {
      id: 'cards',
      label: (s) => (s.cardsOut ? 'Feed the cards in' : 'Draw the cards out'),
      run(s, p) {
        if (s.reading) return p.refuse('The needles are in the holes. Lift the bail first.', COPIES.map((c) => `${c}-q1`))
        p.play(['withdraw-clear-cards'], { only: COPIES.map((c) => `${c}-card-travel`), reverse: s.cardsOut, say: s.cardsOut ? 'Cards fed back under the needles' : 'Cards drawn out 24 mm: nothing catches' })
        p.then(() => { s.cardsOut = !s.cardsOut })
      },
    },
  ],
  sequenceLabel: 'Lift, drop, read',
  sequence: [['bail', (s) => !s.reading], ['bail', (s) => s.reading]],
}
