// Pin-tumbler lock (rung 33). Five key pins and five drivers on springs. The right key lifts
// every pin pair so its split sits on the shear line and the plug turns. The wrong key's third
// cut is one step deep: driver 3 stays across the shear line and holds the plug.
const PINS = ['kp', 'dr']
const RIDE = ['enter', 'ride-1', 'ride-2', 'ride-3', 'ride-4', 'ride-5']
const WRONG = ['wrong-enter', 'wrong-ride-1', 'wrong-ride-2', 'wrong-ride-3', 'wrong-ride-4', 'wrong-ride-5']
const pinsOnly = (key) => [key, ...[1, 2, 3, 4, 5].flatMap((n) => PINS.map((p) => `${p}${n}`))]
const DRIVERS = [1, 2, 3, 4, 5].map((n) => `dr${n}`)

export default {
  title: 'Try the keys',
  home: { pose: 'no-key', set: { plug: 0, key: 0, wkey: 0 } },
  state: () => ({ key: null, turned: false }),
  howTo: [
    'Insert the key: each cut lifts its key pin and driver as it passes.',
    'Seated, every pin pair splits on the shear line. Turn the plug 90°.',
    'Turn back before you pull the key: a turned plug traps it.',
    'With no key, or the wrong key, the drivers cross the shear line and the plug turns about 1° and stops.',
  ],
  status(s, v) {
    const split = [1, 2, 3, 4, 5].map((n) => (Math.abs(v[`dr${n}`] + 5.8) < 0.2 ? '·' : '✗')).join('')
    return [
      `Key     ${s.key === 'right' ? 'right key in' : s.key === 'wrong' ? 'wrong key in' : 'none'}`,
      `Pins    ${s.key ? split : '-----'}  (· on the shear line)`,
      `Plug    ${s.turned ? 'turned  open' : 'home    locked'}  ${v.plug.toFixed(1).padStart(5)}°`,
    ]
  },
  actions: [
    {
      id: 'key',
      label: (s) => (s.key === 'right' ? 'Pull the key out' : 'Insert the key'),
      show: (s) => s.key !== 'wrong',
      run(s, p) {
        if (s.key === 'wrong') return p.refuse('Pull the wrong key out first.')
        if (s.key === 'right') {
          if (s.turned) return p.refuse('The turned plug traps the key. Turn it back first.', ['plug'])
          p.play(RIDE, { only: pinsOnly('key'), reverse: true, say: 'Key drawn out: the pins drop as each cut passes' })
          return p.then(() => { s.key = null })
        }
        p.play(RIDE, { only: pinsOnly('key'), say: 'Key going in: each cut lifts its pin pair' })
        p.then(() => { s.key = 'right' })
      },
    },
    {
      id: 'wrong',
      label: (s) => (s.key === 'wrong' ? 'Pull the wrong key out' : 'Insert the wrong key'),
      show: (s) => s.key !== 'right',
      run(s, p) {
        if (s.key === 'wrong') {
          p.play(WRONG, { only: pinsOnly('wkey'), reverse: true, say: 'Wrong key drawn out' })
          p.pose(null, { set: { wkey: 0, key: 0 }, say: 'Keys swapped back' })
          return p.then(() => { s.key = null })
        }
        p.pose(null, { set: { key: -200 }, say: 'Right key set aside' })
        p.play(WRONG, { only: pinsOnly('wkey'), say: 'Wrong key going in: its third cut is one step deep' })
        p.then(() => { s.key = 'wrong' })
      },
    },
    {
      id: 'turn',
      label: (s) => (s.turned ? 'Turn the plug back' : 'Turn the plug'),
      run(s, p) {
        if (s.turned) { p.play(['turn'], { only: ['plug'], reverse: true, say: 'Plug turned home' }); return p.then(() => { s.turned = false }) }
        if (s.key === 'right') { p.play(['turn'], { only: ['plug'], say: 'Every split on the shear line: the plug turns 90°' }); return p.then(() => { s.turned = true }) }
        if (s.key === 'wrong') return p.attempt('wrong-blocked', { only: ['plug'], glow: ['dr3'], say: 'Driver 3 crosses the shear line: the plug turns 1.2° and stops' })
        p.attempt('no-key', { only: ['plug'], glow: DRIVERS, say: 'No key: all five drivers cross the shear line, the plug turns 1.2° and stops' })
      },
    },
  ],
  sequenceLabel: 'Key in, turn',
  sequence: [['key', (s) => s.key === 'right'], ['turn', (s) => s.turned]],
}
