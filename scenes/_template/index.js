// Starter scene. Copy this folder to scenes/<your-id>/, then add it to js/scenes.js.
//
// The shell calls:
//   mount({ stage, below }) once when the scene opens. Build canvases into `stage`,
//                            and put any buttons/text into `below` (the strip under the canvas).
//   resize(W, H, dpr)        whenever the stage changes size (CSS pixels + pixel ratio).
//   frame(dt)                every animation frame (dt = seconds since the last frame).
//   destroy()                when you navigate away: remove listeners, free the GPU.
// Optional: export `css` (a URL) and the shell loads that stylesheet only while this scene is open.

import FRAG from './scene.frag.js';
import { createShaderCanvas, noWebGL } from '../../js/lib/gl.js';

export function mount({ stage, below }) {
  const fx = createShaderCanvas(stage, FRAG, { label: 'Template scene' });
  if (!fx) return noWebGL(stage);
  const { gl, U } = fx;

  let t = 0, mouse = [0.5, 0.5], W = 1, H = 1;
  const onMove = e => {
    const r = stage.getBoundingClientRect();
    mouse = [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height];
  };
  stage.addEventListener('pointermove', onMove);

  return {
    resize(w, h, dpr) { W = w; H = h; fx.resize(w, h, dpr); },
    frame(dt) {
      t += dt;
      gl.uniform1f(U.u_time, t);
      gl.uniform2f(U.u_mouse, mouse[0] * fx.canvas.width, mouse[1] * fx.canvas.height);
      fx.draw();
    },
    destroy() {
      stage.removeEventListener('pointermove', onMove);
      fx.destroy();
    }
  };
}
