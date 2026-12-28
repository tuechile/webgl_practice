// The shell: shows one scene at a time in the stage and switches between them.
// It owns the things every scene shares: the animation loop, resizing, the arrows,
// the ← → keys, the #id in the URL, and loading/unloading each scene's CSS.
//
// A scene module (scenes/<id>/index.js) exports:
//   mount({ stage, below })  → returns { resize(W, H, dpr), frame(dt), destroy() }
//   css (optional)           → URL of a stylesheet to load while the scene is open
// `stage` is the canvas box; `below` is the strip under it (the pond puts its duck buttons there).

import { scenes } from './scenes.js';
import { applyGrain } from './lib/grain.js';

const $ = id => document.getElementById(id);
const stage = $('stage'), below = $('below'), prev = $('prev'), next = $('next'), label = $('sceneLabel');
applyGrain($('grain'));

let current = null, currentCss = null, index = -1, switching = false;
const wait = ms => new Promise(r => setTimeout(r, ms));

function loadCss(href) {
  return new Promise(resolve => {
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = href;
    link.onload = link.onerror = () => resolve(link);
    document.head.append(link);
  });
}

async function show(i) {
  if (switching || !scenes.length) return;
  i = (i + scenes.length) % scenes.length;
  if (i === index) return;
  switching = true;
  const scene = scenes[i];

  if (current) { stage.classList.add('is-leaving'); await wait(220); }
  const mod = await scene.load();                       // download the scene (cached after the first time)
  current?.destroy(); currentCss?.remove();
  current = null; currentCss = null;
  stage.removeAttribute('style'); below.removeAttribute('style'); below.innerHTML = '';

  if (mod.css) currentCss = await loadCss(mod.css);
  current = mod.mount({ stage, below });
  index = i;
  resize();
  stage.classList.remove('is-leaving');

  document.title = `${scene.title} · WebGL practice`;
  label.textContent = scene.title;
  if (location.hash.slice(1) !== scene.id) history.replaceState(null, '', '#' + scene.id);
  if (scenes.length > 1) {
    prev.setAttribute('aria-label', `Previous: ${scenes[(i - 1 + scenes.length) % scenes.length].title}`);
    next.setAttribute('aria-label', `Next: ${scenes[(i + 1) % scenes.length].title}`);
  }
  switching = false;
}

const fromHash = () => Math.max(0, scenes.findIndex(s => s.id === location.hash.slice(1)));

// arrows + keys + URL
const many = scenes.length > 1;
prev.hidden = next.hidden = !many;
prev.addEventListener('click', () => show(index - 1));
next.addEventListener('click', () => show(index + 1));
addEventListener('keydown', e => {
  if (!many || e.target.closest('input, textarea, select')) return;
  if (e.key === 'ArrowLeft') show(index - 1);
  if (e.key === 'ArrowRight') show(index + 1);
});
addEventListener('hashchange', () => show(fromHash()));

// size: every scene gets the stage's size in CSS pixels plus the pixel ratio
function resize() {
  if (!current) return;
  current.resize(stage.clientWidth, stage.clientHeight, Math.min(devicePixelRatio || 1, 2));
}
new ResizeObserver(resize).observe(stage);

// one animation loop for whichever scene is open
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (current && !document.hidden) current.frame(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

show(fromHash());
