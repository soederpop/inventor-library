// Spring padlock (rung 32). A spring latch holds the shackle; pressing the button draws the
// latch and the shackle springs up. Pushing the shackle down cams the latch in on its ramp
// until the notch lets it snap back.
export default {
  title: 'Work the padlock',
  home: { pose: 'close', set: { shackle: 0.3, latch: 3.7 } },
  state: () => ({ open: false }),
  howTo: [
    'Press the button: the latch draws back and the spring lifts the shackle 24 mm.',
    'Push the shackle down: its ramp cams the latch in, and the latch snaps into the notch at the bottom.',
    'Pulling a shut shackle lifts it onto the latch\'s square face, which holds it.',
  ],
  status: (s, v) => [
    `Shackle  ${s.open ? 'up       open' : 'down     locked'}  ${v.shackle.toFixed(1).padStart(5)} mm`,
    `Latch    ${v.latch.toFixed(1).padStart(5)} mm`,
  ],
  actions: [
    {
      id: 'press',
      label: (s) => (s.open ? 'Push the shackle down' : 'Press the button'),
      run(s, p) {
        if (s.open) p.play(['close'], { say: 'Shackle pushed down: the ramp cams the latch in, then it snaps into the notch' })
        else p.play(['press'], { say: 'Button pressed: the latch draws back and the shackle springs up' })
        p.then(() => { s.open = !s.open })
      },
    },
    {
      id: 'pull',
      label: () => 'Pull the shackle',
      run(s, p) {
        if (s.open) return p.refuse('Already open.')
        p.attempt('hold-square', { only: ['shackle'], glow: ['latch'], say: 'The shackle lifts 0.4 mm onto the latch\'s square face and stops' })
      },
    },
  ],
}
