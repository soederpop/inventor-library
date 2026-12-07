// Roller freewheel (rung 60). The motion proof holds the ring and turns the hub: 0.5° in the
// drive direction wedges every roller; 12° the other way rolls them 1.9 mm down their ramps,
// clear of the ring. That the wedged hub then drives the ring is the physics sim's proof, so
// the player says it and does not turn the ring.
const ROLLERS = ['roll-1', 'roll-2', 'roll-3', 'roll-4', 'roll-5', 'roll-6']

export default {
  title: 'Work the freewheel',
  home: { pose: 'engage', set: {} },
  state: () => ({ at: 'rest' }),
  howTo: [
    'Turn the hub forward: after 0.5° all six rollers wedge between their ramps and the ring. From there the hub drives the ring.',
    'Turn the hub back: the rollers roll down their ramps, leave the ring, and the ring coasts.',
    'The ring is held still here. The physics sim proved the drive: 300 N·mm with under 1° of lost motion.',
  ],
  status: (s, v) => [
    `Hub      ${v.hub.toFixed(1).padStart(6)}°   ${s.at === 'locked' ? 'locked to the ring' : s.at === 'free' ? 'free' : 'at rest'}`,
    `Rollers  ${(v['roll-1'] ?? 0).toFixed(2).padStart(6)} mm down the ramp`,
  ],
  actions: [
    {
      id: 'forward',
      label: () => 'Turn the hub forward',
      run(s, p) {
        if (s.at === 'locked') return p.refuse('Locked: the rollers are wedged. Turned on, the hub takes the ring with it (proven in the physics sim).', ROLLERS)
        if (s.at === 'free') p.play(['free'], { reverse: true, say: 'Hub turned forward: the springs push the rollers back up their ramps' })
        p.play(['engage'], { say: 'After 0.5° every roller wedges between ramp and ring' })
        p.then(() => { s.at = 'locked' })
      },
    },
    {
      id: 'back',
      label: () => 'Turn the hub back',
      run(s, p) {
        if (s.at === 'free') return p.refuse('Already free: the rollers are clear of the ring, so the hub turns on without it.')
        if (s.at === 'locked') p.play(['engage'], { reverse: true, say: 'Hub eased back: the wedge lets go' })
        p.play(['free'], { say: 'Turned back 12°: the rollers roll 1.9 mm down their ramps and leave the ring' })
        p.then(() => { s.at = 'free' })
      },
    },
  ],
  sequenceLabel: 'Lock, free, lock',
  sequence: [['forward', (s) => s.at === 'locked'], ['back'], ['forward']],
}
