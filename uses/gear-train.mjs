// Shared spec for reducers whose proof turns the input one turn per drive (turn-1 .. turn-N),
// with N input turns bringing the output once round. Turns play in order and wrap, so the
// output keeps counting the way the proof measured it.
export function gearTrain({ title, turns, ratio, howTo, outputNote = '' }) {
  const turn = (k) => `turn-${(k % turns) + 1}`
  const deg = (x) => `${x.toFixed(1).padStart(8)}°`
  return {
    title,
    home: { pose: 'turn-1', set: {} },
    state: () => ({ done: 0 }),
    howTo,
    status: (s, v) => [
      `Input   ${deg(v.input)}  ${(v.input / 360).toFixed(2)} turns`,
      `Output  ${deg(v.output)}  ${(v.output / 360).toFixed(3)} turns${outputNote}`,
      `Ratio   ${ratio}`,
    ],
    actions: [
      {
        id: 'one',
        label: () => 'Turn the input one turn',
        run(s, p) {
          p.play([turn(s.done)], { seconds: 1.4, say: `Input turn ${(s.done % turns) + 1} of ${turns}` })
          p.then(() => { s.done++ })
        },
      },
      {
        id: 'round',
        label: () => 'Turn until the output goes round once',
        run(s, p) {
          const left = turns - (s.done % turns)
          p.play(Array.from({ length: left }, (_, i) => turn(s.done + i)), { seconds: Math.max(0.35, 6 / turns), say: `${left} input turns: the output comes once round` })
          p.then(() => { s.done += left })
        },
      },
    ],
  }
}
