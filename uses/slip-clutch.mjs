// Slip clutch (rung 61). Face teeth held together by a spring; the nut sets the spring and so
// the slip torque. Over the limit, the driven disc lifts 1.26 mm over one 20° tooth and drops
// back. The torques are the inventor's hand calculation, which the brief asks for in place of a sim.
const SETTINGS = [
  { nut: 0, ride: 'ride-1', torque: 100 },
  { nut: -4, ride: 'ride-2', torque: 200 },
  { nut: -12, ride: 'ride-3', torque: 400 },
]

export default {
  title: 'Work the slip clutch',
  home: { pose: 'ride-1', set: {} },
  state: () => ({ setting: 0 }),
  howTo: [
    'Set the nut: each marked position presses the spring more, for a slip torque of 100, 200 or 400 N·mm.',
    'Overload the clutch: the teeth ride up 1.26 mm and over, the clutch clicks round one tooth, and nothing breaks.',
    'Below the set torque the teeth stay meshed and the clutch drives.',
  ],
  status: (s, v) => [
    `Nut      ${v.nut.toFixed(1).padStart(6)} mm   slips at ${SETTINGS[s.setting].torque} N·mm (by hand)`,
    `Disc     ${v.lift.toFixed(2).padStart(6)} mm lift`,
    `Slipped  ${v.slip.toFixed(0).padStart(6)}°`,
  ],
  actions: [
    {
      id: 'nut',
      label: (s) => `Set the nut to ${SETTINGS[(s.setting + 1) % 3].torque} N·mm`,
      run(s, p) {
        const next = (s.setting + 1) % 3
        p.pose(SETTINGS[next].ride, { only: ['nut'], say: `Nut moved to the ${SETTINGS[next].torque} N·mm mark` })
        p.then(() => { s.setting = next })
      },
    },
    {
      id: 'slip',
      label: () => 'Overload it',
      run(s, p) {
        p.play([SETTINGS[s.setting].ride], { only: ['slip', 'lift'], carry: { slip: 20 }, seconds: 1.4, say: `Over ${SETTINGS[s.setting].torque} N·mm: the teeth ride up and over one tooth` })
      },
    },
  ],
}
