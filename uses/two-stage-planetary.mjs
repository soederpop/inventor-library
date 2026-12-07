// Two-stage planetary (rung 58). The first stage's carrier drives the second stage's sun.
import { gearTrain } from './gear-train.mjs'

export default gearTrain({
  title: 'Turn the two-stage gearbox',
  turns: 16,
  ratio: '16 : 1, same direction (4 : 1 twice)',
  howTo: [
    'Turn the input: the first stage turns its carrier a quarter as far, and that carrier is the second stage\'s sun.',
    'Sixteen input turns bring the output once round, the same way.',
  ],
})
