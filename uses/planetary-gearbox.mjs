// Planetary gearbox (rung 57). Sun on the input, planets on the output carrier, ring fixed.
import { gearTrain } from './gear-train.mjs'

export default gearTrain({
  title: 'Turn the planetary gearbox',
  turns: 4,
  ratio: '4 : 1, same direction',
  howTo: [
    'Turn the input: the sun turns the planets, which roll round the fixed ring and carry the output with them.',
    'Four input turns bring the output once round, the same way.',
  ],
})
