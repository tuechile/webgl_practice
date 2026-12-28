// The canvases, in order. The left/right arrows walk through this list (and wrap around).
// Each scene lives in its own folder and is only downloaded when you navigate to it.
//
// To add one: copy scenes/_template to scenes/<your-id>, then add a line here.
//   id     → used in the URL: yoursite.com/#pond
//   title  → shown to screen readers and in the browser tab

export const scenes = [
  { id: 'pond', title: 'Duck pond', load: () => import('../scenes/pond/index.js') },
  // { id: 'my-scene', title: 'My scene', load: () => import('../scenes/my-scene/index.js') },
];
