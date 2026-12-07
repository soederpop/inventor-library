// Push-latch drawer (rung 37). Push to open, push to close: a free arm's pin runs round a heart
// cam. Pressed 4 mm and let go, a latched drawer springs out; pressed in from out, it latches.
export default {
  title: 'Work the drawer',
  home: { pose: 'release-1', set: { drawer: -0.3, arm: 0 } },
  state: () => ({ out: false }),
  howTo: [
    'Press the shut drawer 4 mm and let go: the arm\'s pin leaves the heart\'s notch and the drawer springs out 10 mm.',
    'Push the open drawer in past shut and let go: the pin falls into the notch and holds it.',
  ],
  status: (s, v) => [
    `Drawer  ${s.out ? 'out' : 'latched'}  ${v.drawer.toFixed(1).padStart(5)} mm`,
    `Arm     ${v.arm.toFixed(1).padStart(5)}°`,
  ],
  actions: [
    {
      id: 'press',
      label: (s) => (s.out ? 'Push the drawer shut' : 'Press the drawer'),
      run(s, p) {
        if (s.out) p.play(['push-1', 'release-1'], { say: 'Pushed in 4 mm past shut and let go: the pin drops into the heart\'s notch' })
        else p.play(['push-2', 'release-2'], { say: 'Pressed 4 mm and let go: the pin leaves the notch and the spring pushes the drawer out' })
        p.then(() => { s.out = !s.out })
      },
    },
  ],
}
