// Sequential puzzle box (rung 36). Four moves in one order: slide the panel, turn the knob,
// press the button, lift the lid. Each part locks the next, and each holds the one before it
// while it is out of home, so the box also closes only in reverse order.
export default {
  title: 'Open the box',
  home: { pose: 'open-1-panel', set: { panel: 0, knob: 0, plunger: 0, lid: 0 } },
  state: () => ({ panel: false, knob: false, button: false, lid: false }),
  howTo: [
    'Slide the side panel 12 mm. It uncovers the knob.',
    'Turn the knob 90°. Its disc frees the button.',
    'Press the button. The plunger draws back from the lid.',
    'Lift the lid. Close in reverse: lid, button, knob, panel.',
    'Out of order, each move is held: the panel stops at 5 mm while the knob is turned, the knob will not turn under the panel, the button and lid move 0.2 mm.',
  ],
  status: (s, v) => [
    `Panel   ${s.panel ? 'slid   ' : 'shut   '} ${v.panel.toFixed(1).padStart(5)} mm`,
    `Knob    ${s.knob ? 'turned ' : 'home   '} ${v.knob.toFixed(1).padStart(5)}°`,
    `Button  ${s.button ? 'pressed' : 'out    '} ${v.plunger.toFixed(1).padStart(5)} mm`,
    `Lid     ${s.lid ? 'open   ' : 'shut   '} ${v.lid.toFixed(1).padStart(5)} mm`,
  ],
  actions: [
    {
      id: 'panel',
      label: (s) => (s.panel ? 'Slide the panel back' : 'Slide the panel'),
      run(s, p) {
        if (!s.panel) { p.play(['open-1-panel'], { only: ['panel'], say: 'Panel slid 12 mm: the knob is uncovered' }); return p.then(() => { s.panel = true }) }
        if (s.knob) return p.attempt('panel-held-by-knob', { only: ['panel'], glow: ['knob'], say: 'The turned knob holds the panel: it stops 5 mm short' })
        p.play(['close-4-panel'], { only: ['panel'], say: 'Panel slid shut over the knob' })
        p.then(() => { s.panel = false })
      },
    },
    {
      id: 'knob',
      label: (s) => (s.knob ? 'Turn the knob back' : 'Turn the knob'),
      run(s, p) {
        if (!s.knob) {
          if (!s.panel) return p.attempt('knob-blocked', { only: ['knob'], glow: ['panel'], say: 'The panel covers the knob: it turns less than 1° and stops' })
          p.play(['open-2-knob'], { only: ['knob'], say: 'Knob turned 90°: its disc frees the button' })
          return p.then(() => { s.knob = true })
        }
        if (s.button) return p.attempt('knob-held-by-button', { only: ['knob'], glow: ['plunger'], say: 'The pressed button holds the knob: it turns back 1.6° and stops' })
        p.play(['close-3-knob'], { only: ['knob'], say: 'Knob turned home: its disc blocks the button again' })
        p.then(() => { s.knob = false })
      },
    },
    {
      id: 'button',
      label: (s) => (s.button ? 'Let the button out' : 'Press the button'),
      run(s, p) {
        if (!s.button) {
          if (!s.knob) return p.attempt('button-blocked-home', { only: ['plunger'], glow: ['knob'], say: 'The knob\'s disc blocks the button: it moves 0.2 mm' })
          p.play(['open-3-button'], { only: ['plunger'], say: 'Button pressed 5.5 mm: the plunger draws back from the lid' })
          return p.then(() => { s.button = true })
        }
        p.play(['close-2-release'], { only: ['plunger'], say: s.lid ? 'Button out: the plunger waits for the lid\'s ramp' : 'Button out: the plunger locks the lid' })
        p.then(() => { s.button = false })
      },
    },
    {
      id: 'lid',
      label: (s) => (s.lid ? 'Close the lid' : 'Lift the lid'),
      run(s, p) {
        if (!s.lid) {
          if (!s.button) return p.attempt('lid-locked-home', { only: ['lid'], glow: ['plunger'], say: 'The plunger holds the lid: it moves 0.2 mm' })
          p.play(['open-4-lid'], { only: ['lid'], say: 'Lid slid open 80 mm' })
          return p.then(() => { s.lid = true })
        }
        if (s.button) p.play(['close-1-lid'], { only: ['lid'], say: 'Lid slid shut' })
        else p.play(['relatch-ramp'], { only: ['lid', 'plunger'], say: 'Lid slid shut: its ramp pushes the plunger back and it snaps in' })
        p.then(() => { s.lid = false })
      },
    },
  ],
  sequenceLabel: 'Open it, in order',
  sequence: [['panel', (s) => s.panel], ['knob', (s) => s.knob], ['button', (s) => s.button], ['lid', (s) => s.lid]],
}
