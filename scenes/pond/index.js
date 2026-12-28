// Scene: duck pond.
// Click the water to toss bread; click a duck under the pond to add one.
//
// Files in this folder:
//   pond.frag.js  the shader: water, ripples, bread, ducks, pond edge, grain
//   sim.js        duck + bread behaviour (plain JS)
//   reeds.js      reeds, drawn on a 2D canvas over the shader
//   buttons.js    the two duck buttons under the pond
//   pond.css      styles for those buttons
//
// Dev options in the URL: ?water=0..4 (calm, ripple lines, caustics, streaks, marbled)
//                         ?view=1..4  (noise, pond mask, duck SDF, no grain)

import FRAG from './pond.frag.js';
import BUTTONS from './buttons.js';
import { createSim } from './sim.js';
import { createReeds } from './reeds.js';
import { createShaderCanvas, noWebGL } from '../../js/lib/gl.js';

export const css = new URL('./pond.css', import.meta.url).href;

export function mount({ stage, below }) {
  const fx = createShaderCanvas(stage, FRAG, { label: 'Top-down pond with ducks swimming; click the water to drop bread' });
  if (!fx) return noWebGL(stage);
  const { gl, U } = fx;

  const params = new URLSearchParams(location.search);
  const view = +(params.get('view') || 0);
  const water = params.has('water') ? +params.get('water') : 2;     // 2 = caustics
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let playing = !reduced, T = 2;
  let W = 1, H = 1, pond = [0.5, 0.36];

  // reeds on their own 2D canvas, on top of the shader
  const rc = document.createElement('canvas');
  rc.setAttribute('aria-hidden', 'true');
  stage.append(rc);
  const reeds = createReeds(rc.getContext('2d'));
  if (view !== 0 && view !== 4) rc.style.opacity = 0.25;
  stage.classList.toggle('raw', view !== 0);
  stage.style.cursor = 'crosshair';

  const sim = createSim();
  below.innerHTML = BUTTONS;

  // the ground colour around the pond = the stage's background colour
  const m = getComputedStyle(stage).backgroundColor.match(/[\d.]+/g);
  const bg = m ? m.slice(0, 3).map(v => v / 255) : [0.95, 0.94, 0.91];

  // stage px → pond units (centred, 1 unit = stage height, y up)
  const toPond = e => {
    const r = stage.getBoundingClientRect();
    return [(e.clientX - r.left - W / 2) / H, (H / 2 - (e.clientY - r.top)) / H];
  };
  const onFeed = e => { const [x, y] = toPond(e); if (sim.dropCrumb(x, y, T)) playing = true; };
  const onAdd = e => {
    const b = e.target.closest('#addWhite, #addMallard'); if (!b) return;
    sim.addDuck(b.id === 'addMallard' ? 1 : 0, T); playing = true;
  };
  stage.addEventListener('click', onFeed);
  below.addEventListener('click', onAdd);

  return {
    resize(w, h, dpr) {
      W = w; H = h;
      pond = [Math.max(0.2, 0.5 * W / H - 0.055), 0.37];
      fx.resize(W, H, dpr);
      rc.width = Math.round(W * dpr); rc.height = Math.round(H * dpr);
      reeds.resize(W, H, dpr, pond);
      sim.resize(W, H, pond);
      below.style.marginTop = -Math.round(H * (0.5 - pond[1] - 0.02)) + 'px';   // tuck the ducks up under the pond
    },
    frame(dt) {
      if (playing) { T += dt; sim.step(dt, T); }
      gl.uniform1f(U.u_time, T);
      gl.uniform1f(U.u_view, view);
      gl.uniform1f(U.u_water, water);
      gl.uniform3fv(U.u_bg, bg);
      gl.uniform2fv(U.u_pond, pond);
      sim.upload(gl, U, T);
      fx.draw();
      reeds.draw(T);
    },
    destroy() {
      stage.removeEventListener('click', onFeed);
      below.removeEventListener('click', onAdd);
      stage.classList.remove('raw');
      fx.destroy(); rc.remove();
    }
  };
}
