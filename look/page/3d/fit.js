// What the games ask about the screen: one place, for every game here. (How big words and buttons are is in fit.css.)
const SCREEN = {
  // Is there a mouse or trackpad? Then the hints talk about keys and clicks instead of thumbs.
  mouse: () => matchMedia('(hover: hover) and (pointer: fine)').matches,
  // How sharp a 3D game draws: as sharp as the screen, but never more dots than a big tablet has, so that a 4K monitor stays quick.
  // Ask again after a resize: browser zoom, or another monitor, changes the answer.
  sharp: (most = 2) => Math.min(devicePixelRatio || 1, most, Math.max(1, Math.sqrt(5.4e6 / (innerWidth * innerHeight)))),
};
