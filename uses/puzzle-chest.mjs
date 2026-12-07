// Puzzle chest (rung 40). Four library locks hold one spring slide bolt (`bar`) under the lid:
// a push-latch drawer, a three-wheel combination dial (12·27·5), a lever key, and a time-delay
// lock whose knob draws its bolt only after the wound timer runs down. Drive names are the
// proof's: open-1 … open-8, relock-1 … relock-7, and the "left locked" poses.
const LOCKS = {
  drawer: { label: 'drawer', holder: 'heart-drawer-113' },
  dial: { label: 'dial', holder: 'lock-bolt-t6' },
  key: { label: 'key', holder: 'lever-lock-bolt-t12' },
  knob: { label: 'timer bolt', holder: 'rack-bolt-t12' },
}
const DIAL = [1, 2, 3, 4, 5, 6, 7].map((n) => `open-3-dial-${n}-dial-12-27-5-part-${n}`)
const lidFirst = (p) => p.refuse('Close the lid first: the proof relocks with the lid shut.')

export default {
  title: 'Open the chest',
  // The proof's closed pose, with the lid and bar at rest (that pose has them mid-pull).
  home: { pose: 'shut-all-four-locked', set: { lid: 0, bar: 0, 'delay-bolt': 0 } },
  state: () => ({ drawer: false, dial: false, key: false, knob: false, timer: 'idle', lid: false, wound: false }),
  howTo: [
    'Four locks hold one slide bolt under the lid. All four must be open before the lid lifts.',
    'Drawer: press it in 4 mm and let go. The heart cam lets it spring out.',
    'Dial: right, left, right to 12 · 27 · 5, then back to the drop and on to pull the bolt.',
    'Key: one full turn draws the lever lock\'s bolt.',
    'Timer: wind the lever. The block holds the knob\'s bolt until the timer runs down (about 24 s on the bench). Then pull the knob.',
    'Lift the lid. With a lock still shut it rises a little and stops on the slide bolt.',
  ],
  status(s) {
    const t = s.timer === 'running' ? 'running' : s.wound ? 'run down' : 'not wound'
    return [
      `Drawer     ${s.drawer ? 'out       open' : 'latched   locked'}`,
      `Dial       ${s.dial ? '12·27·5   open' : 'scrambled locked'}`,
      `Key        ${s.key ? 'turned    open' : 'home      locked'}`,
      `Timer      ${t}`,
      `Knob bolt  ${s.knob ? 'drawn     open' : 'thrown    locked'}`,
      `Lid        ${s.lid ? 'open' : 'shut'}`,
    ]
  },
  actions: [
    {
      id: 'drawer',
      label: (s) => (s.drawer ? 'Push the drawer shut' : 'Press the drawer'),
      run(s, p) {
        if (s.lid) return lidFirst(p)
        if (s.drawer) p.play(['relock-3-press-drawer', 'relock-4-drawer-latches'], { only: ['latch-'], say: 'Drawer pushed in past the heart cam: latched' })
        else p.play(['open-1-press-drawer', 'open-2-drawer-pops-out'], { only: ['latch-'], say: 'Drawer pressed 4 mm, released: it springs out 10 mm' })
        p.then(() => { s.drawer = !s.drawer })
      },
    },
    {
      id: 'dial',
      label: (s) => (s.dial ? 'Spin the dial to relock' : 'Dial 12 · 27 · 5'),
      run(s, p) {
        if (s.lid) return lidFirst(p)
        if (s.dial) {
          p.play(['relock-5-dial-throws-bolt', 'relock-6-dial-lifts-lever'], { only: ['comb-'], say: 'Dial turned on: it throws the bolt and lifts the lever off the gates' })
        } else {
          DIAL.forEach((d, i) => p.play([d], { only: ['comb-'], say: `Dialling 12 · 27 · 5: move ${i + 1} of 7` }))
          p.play(['open-3-dial-8-drop-12-27-5'], { only: ['comb-'], say: 'Back to the drop: the lever falls into the three gates' })
          p.play(['open-3-dial-9-pull-12-27-5'], { only: ['comb-'], say: 'On a little: the lever pulls the bolt' })
        }
        p.then(() => { s.dial = !s.dial })
      },
    },
    {
      id: 'key',
      label: (s) => (s.key ? 'Turn the key back' : 'Turn the key'),
      run(s, p) {
        if (s.lid) return lidFirst(p)
        if (s.key) p.play(['relock-2-turn-key-back'], { only: ['lever-'], say: 'One turn back: the bit throws the bolt' })
        else p.play(['open-4-turn-key'], { only: ['lever-'], say: 'One turn: the bit lifts all three levers to their gates and draws the bolt' })
        p.then(() => { s.key = !s.key })
      },
    },
    {
      id: 'wind',
      label: () => 'Wind the timer',
      run(s, p) {
        if (s.lid) return lidFirst(p)
        if (s.knob) return p.refuse('Push the knob in first: the block sets against a thrown bolt.')
        if (s.timer === 'running') return p.refuse('The timer is still running.')
        p.play(['open-5-wind-timer'], { only: ['delay-'], say: 'Wind lever turned 90°: spring wound, block set against the bolt' })
        p.then(() => { s.timer = 'running'; s.wound = true })
        p.play(['open-6-timer-runs'], { only: ['delay-'], carry: { 'delay-great': 24 / 80.64 }, seconds: 8, say: 'Timer running: the escapement lets the great wheel back (24 s on the bench, 8 s here)' })
        p.then(() => { s.timer = 'idle' })
      },
    },
    {
      id: 'knob',
      label: (s) => (s.knob ? 'Push the knob in' : 'Pull the knob'),
      run(s, p) {
        if (s.lid) return lidFirst(p)
        if (s.timer === 'running') return p.refuse('The block still holds the bolt. Wait for the timer to run down.', ['delay-block'])
        if (s.knob) p.play(['relock-7-knob-throws-bolt'], { only: ['delay-'], say: 'Knob pushed in: the rack throws the bolt' })
        else p.play(['open-7-knob-draws-bolt'], { only: ['delay-'], say: s.wound ? 'Timer run down, block clear: the knob draws the bolt 12 mm' : 'Knob drawn without winding. Known gap: the block is free at rest, so the timer can be skipped (fix: delay lock Rev B)' })
        // Pushing the knob in ends the cycle: the next opening needs a fresh wind.
        p.then(() => { s.knob = !s.knob; if (!s.knob) s.wound = false })
      },
    },
    {
      id: 'lid',
      label: (s) => (s.lid ? 'Close the lid' : 'Lift the lid'),
      run(s, p) {
        if (s.lid) {
          p.play(['relock-1-lid-closes'], { only: ['lid', 'bar'], say: 'Lid down: its bevelled tongue pushes the slide bolt aside and it snaps home' })
          return p.then(() => { s.lid = false })
        }
        const shut = Object.keys(LOCKS).filter((k) => !s[k])
        if (!shut.length) {
          p.play(['open-8-lid-lifts'], { only: ['lid', 'bar'], say: 'All four open: the tongue pushes the slide bolt aside and the lid lifts' })
          return p.then(() => { s.lid = true })
        }
        // The proof's poses for a 30 N pull with a lock left shut: the lid rises and stops.
        const pose = shut.some((k) => k !== 'drawer') ? 'shut-dial-left-locked' : 'shut-drawer-left-locked'
        p.attempt(pose, { only: ['lid', 'bar'], glow: shut.map((k) => LOCKS[k].holder), say: `The lid stops: still locked by the ${shut.map((k) => LOCKS[k].label).join(', ')}` })
      },
    },
  ],
  sequenceLabel: 'Open it all, in order',
  sequence: [
    ['drawer', (s) => s.drawer], ['dial', (s) => s.dial], ['key', (s) => s.key],
    ['wind', (s) => s.wound || s.knob], ['knob', (s) => s.knob], ['lid', (s) => s.lid],
  ],
}
