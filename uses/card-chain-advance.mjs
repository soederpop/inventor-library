// Card chain and advance (rung 51). Eight cards laced in a loop round a four-sided prism. One
// crank turn reads one card: the cam lets the needles forward, holds them, draws them back, and
// only then the Geneva steps the prism a quarter turn to bring the next card under the needles.
// A needle through a hole stands at 7.8 mm (1); one stopped by the card at 4.9 mm (0).
const PATTERNS = ['00000', '10110', '01001', '11111']
const NEEDLES = [1, 2, 3, 4, 5]
const steps = (k) => [`release-${k}`, `read-${k}`, `retract-${k}`, `index-${k}a`, `index-${k}b`, `index-${k}c`, `index-${k}d`]

export default {
  title: 'Run the card chain',
  home: { pose: 'release-1', set: {} },
  state: () => ({ card: 0 }),
  howTo: [
    'Turn the crank once: the needles come forward onto the card under them. Each falls through a hole (1) or stops on the card (0).',
    'The cam draws the needles clear, and only then the Geneva turns the prism a quarter turn to bring up the next card.',
    'The loop holds eight cards, the four test patterns twice. Eight turns bring the first card back.',
  ],
  status: (s, v) => {
    const now = NEEDLES.map((n) => { const q = v[`needle-${n}`] ?? 0; return q > 6.5 ? '1' : q > 3.5 ? '0' : '·' }).join('')
    const k = s.card % 8, card = PATTERNS[k % 4]
    return [
      `Card     ${k + 1} of 8 under the needles, punched ${card}`,
      `Needles  ${now}${now === card ? '  ✓ reads the card' : ''}`,
      `Turns    ${s.card}`,
    ]
  },
  actions: [
    {
      id: 'crank',
      label: () => 'Turn the crank once',
      run(s, p) {
        const k = (s.card % 8) + 1
        p.play(steps(k).slice(0, 2), { say: `Needles forward on card ${k}` })
        p.play(steps(k).slice(2, 3), { say: 'Needles drawn clear of the card' })
        p.play(steps(k).slice(3), { seconds: 0.45, say: 'Prism stepped a quarter turn: the next card comes up' })
        p.then(() => { s.card++ })
      },
    },
  ],
  sequenceLabel: 'Run the whole loop',
  sequence: Array.from({ length: 8 }, () => ['crank']),
}
