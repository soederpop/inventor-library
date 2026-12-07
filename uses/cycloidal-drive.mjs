// Cycloidal drive (rung 59). An eccentric rolls an 11-lobe disc round 12 fixed pins; the
// output plate's pins follow the disc through its holes.
import { gearTrain } from './gear-train.mjs'

export default gearTrain({
  title: 'Turn the cycloidal drive',
  turns: 11,
  ratio: '11 : 1, reversed',
  outputNote: '  (backward)',
  howTo: [
    'Turn the input: the eccentric rolls the disc round the ring of 12 pins. With 11 lobes, each input turn walks the disc back by one pin.',
    'The output plate\'s pins ride in the disc\'s holes and take its slow turn. Eleven input turns bring the output once round, the other way.',
  ],
})
