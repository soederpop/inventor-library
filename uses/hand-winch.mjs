// Hand winch (rung 63): the two-speed gearbox, a 4 : 1 planetary stage, the slip clutch and a
// freewheel with a release-lever brake, on a 30 mm drum. Lifting plays the motion proof's
// drives. Holding, lowering and the 2 kg overload were proven only in the physics sim, so those
// buttons replay the sim's own traces from where the winch stands.
const LIFT = { low: 'low-lift', high: 'high-lift' }
const PER = { low: 47.1, high: 94.2 } // mm of cord per lift drive: 3 crank turns in L, 2 in H
const SIM = {
  hold: 'let go, holds within 1° of the drum',
  lower: 'release lever lowers it under 100 mm/s',
  slip: '2 kg slips the clutch, not the gears',
}
// Carry on from wherever the last move left these joints, rather than snapping to a whole turn:
// the sim replays leave the drum and crank at odd angles.
const ON = { 'gb-input': 1e-6, 'gb-output': 1e-6, drum: 1e-6 }

export default {
  title: 'Work the winch',
  home: { pose: 'low-lift', set: {} },
  state: () => ({ gear: 'low', up: 0 }),
  howTo: [
    'Set the shift lever to L for the slow, light lift or H for the fast one, with the crank at home.',
    'Turn the crank: in L each turn lifts the 500 g weight 15.7 mm at about 0.31 N on the handle; in H, 47.1 mm at about 0.85 N.',
    'Let go: the freewheel and brake hold the weight. The drum turns back less than 1°.',
    'To lower, put the lever in L, keep your hands off the crank and lift the release lever gently. The weight goes down under 100 mm a second; the crank turns backward.',
    'Hang 2 kg and crank: the slip clutch clicks round and the gears are spared.',
    'Hold, lower and overload replay the physics sim. The crank forces are the inventor\'s hand figures.',
  ],
  status: (s, v) => [
    `Gear     ${s.gear === 'low' ? 'L, slow' : 'H, fast'}`,
    `Crank    ${(-v['gb-input'] / 360).toFixed(2).padStart(7)} turns`,
    `Weight   ${v.hook.toFixed(1).padStart(7)} mm up`,
    `Clutch   ${(v['cl-slip'] ?? 0).toFixed(1).padStart(7)}° slipped`,
  ],
  actions: [
    {
      id: 'shift',
      label: (s) => (s.gear === 'low' ? 'Shift to H' : 'Shift to L'),
      run(s, p) {
        const to = s.gear === 'low' ? 'high' : 'low'
        p.pose(LIFT[to], { only: ['gb-rail'], seconds: 0.8, say: `Lever to ${to === 'low' ? 'L' : 'H'}: the dog clutch slides to the ${to === 'low' ? 'slow' : 'fast'} gear` })
        p.then(() => { s.gear = to })
      },
    },
    {
      id: 'lift',
      label: (s) => (s.gear === 'low' ? 'Turn the crank 3 times' : 'Turn the crank twice'),
      run(s, p) {
        p.play([LIFT[s.gear]], { only: ['gb-input', 'gb-output', 'drum'], carry: ON, seconds: 3, say: `The weight rises ${PER[s.gear]} mm` })
        p.then(() => { s.up += PER[s.gear] })
      },
    },
    {
      id: 'hold',
      label: () => 'Let go of the crank',
      run(s, p) {
        if (s.up < 1) return p.refuse('The weight is on the floor. Lift it first.')
        p.replay(SIM.hold, { slow: 2, say: 'Let go: the freewheel holds. The drum turns back under 1° (physics sim, at half speed)' })
      },
    },
    {
      id: 'lower',
      label: () => 'Lift the release lever',
      run(s, p) {
        if (s.gear !== 'low') return p.refuse('Put the shift lever in L first: lowering was proven in L.', ['gb-lever'])
        if (s.up < 5) return p.refuse('The weight is on the floor.')
        p.replay(SIM.lower, { say: 'Release lever lifted: the weight goes down 4.7 mm in 1.1 s against the brake, and the crank turns backward (physics sim)' })
        p.then(() => { s.up -= 4.7 })
      },
    },
    {
      id: 'slip',
      label: () => 'Hang 2 kg and crank',
      run(s, p) {
        if (s.gear !== 'low') return p.refuse('The 2 kg test was proven in L. Shift to L first.', ['gb-lever'])
        p.replay(SIM.slip, { slow: 3, say: 'Too heavy: the clutch clicks round and the drum stays (physics sim, at a third speed)' })
      },
    },
  ],
  sequenceLabel: 'Lift, hold, lower',
  sequence: [['lift'], ['lift'], ['hold'], ['lower'], ['lower']],
}
