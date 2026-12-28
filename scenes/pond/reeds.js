// Reeds around the pond, drawn on a 2D canvas laid over the WebGL canvas.
// createReeds(ctx) keeps its own state; call resize() when the stage changes size, draw(t) each frame.

export function createReeds(ctx) {
  let reeds = [], W = 1, H = 1, dpr = 1, pond = [0.5, 0.36];
  const toPx = (x, y) => [W / 2 + x * H, H / 2 - y * H];

function rnd(s) { s = Math.sin(s * 127.1) * 43758.5453; return s - Math.floor(s); }   // repeatable random
function makeReeds() {
  reeds = []; let k = 1;
  // Keep a root on or inside the shore: clamp it into the pond's rounded box, shrunk by m.
  // Same shape the shader draws (half-size `pond`, corner radius 0.07).
  const intoPond = (x, y, m) => {
    const bx = pond[0] - m, by = pond[1] - m, r = Math.max(0.07 - m, 0.01);
    const sx = Math.sign(x) || 1, sy = Math.sign(y) || 1;
    let ax = Math.min(Math.abs(x), bx), ay = Math.min(Math.abs(y), by);
    const qx = ax - (bx - r), qy = ay - (by - r);
    if (qx > 0 && qy > 0) {                               // in a corner: pull onto the rounded arc
      const L = Math.hypot(qx, qy);
      if (L > r) { ax = bx - r + qx / L * r; ay = by - r + qy / L * r; }
    }
    return [sx * ax, sy * ay];
  };
  const cluster = (x, y, up, hMin, hMax, count) => {
    for (let j = 0; j < count; j++, k++) {
      const [rx, ry] = intoPond(x + (rnd(k) - 0.5) * 0.025, y, 0.012 + rnd(k + 11) * 0.02);
      reeds.push({
        x: rx, y: ry, h: hMin + rnd(k + 9) * (hMax - hMin),
        lean: (rnd(k + 3) - 0.5) * 0.5, cat: rnd(k + 5) > 0.45, ph: rnd(k + 7) * 6.28, up, w: 1.7 + rnd(k + 13) * 0.9
      });
    }
  };
  const [px, py] = pond;
  // denser than before: clusters every ~0.05–0.12 along each edge, most spots filled, 3–6 blades each
  const DENSITY = 0.85;                        // 0..1: chance a spot along the shore gets a clump
  for (let x = -px + 0.03; x < px - 0.02; x += 0.05 + rnd(x * 50) * 0.07) {
    if (rnd(x * 13) < DENSITY) cluster(x, py, 1, 0.08, 0.18, 3 + Math.floor(rnd(x * 7) * 3));
    if (rnd(x * 17) < DENSITY) cluster(x + 0.025, -py, 1, 0.10, 0.22, 3 + Math.floor(rnd(x * 11) * 4));
  }
  for (let y = -py + 0.05; y < py - 0.03; y += 0.05 + rnd(y * 31) * 0.06) {
    if (rnd(y * 19) < DENSITY) cluster(-px, y, 1, 0.07, 0.15, 3 + Math.floor(rnd(y * 3) * 3));
    if (rnd(y * 23) < DENSITY) cluster(px, y, 1, 0.07, 0.15, 3 + Math.floor(rnd(y * 5) * 3));
  }

}
// A tapered blade: walk along the curve and draw its outline as a filled shape,
// wide at the root and shrinking to a fine point at the tip (a stroke has one width everywhere).
function blade(bx, by, cx, cy, tx, ty, w) {
  const N = 14, L = [], R = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, v = 1 - u;
    const px = v * v * bx + 2 * v * u * cx + u * u * tx, py = v * v * by + 2 * v * u * cy + u * u * ty;   // point on the curve
    let dx = 2 * v * (cx - bx) + 2 * u * (tx - cx), dy = 2 * v * (cy - by) + 2 * u * (ty - cy);         // its direction
    const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    const hw = w * Math.pow(v, 1.3) + 0.12;   // power > 1: stays wide low down, then narrows fast                                                              // half-width: w at the root -> ~0 at the tip
    L.push([px - dy * hw, py + dx * hw]); R.push([px + dy * hw, py - dx * hw]);
  }
  ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
  for (const q of L) ctx.lineTo(q[0], q[1]);
  for (let i = R.length - 1; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  // Fade along the blade: see-through at the root, solid by a third of the way up,
  // so the wide end melts into the water instead of ending in a hard edge.
  const g = ctx.createLinearGradient(bx, by, tx, ty);
  g.addColorStop(0, 'rgba(112,150,96,0)');
  g.addColorStop(0.35, 'rgba(112,150,96,.92)');
  g.addColorStop(1, 'rgba(112,150,96,.92)');
  ctx.closePath(); ctx.fillStyle = g; ctx.fill();
  // A soft green haze where the blade meets the water: the "blurred" root.
  const hz = ctx.createRadialGradient(bx, by - w * 2, 0, bx, by - w * 2, w * 6);
  hz.addColorStop(0, 'rgba(112,150,96,.32)'); hz.addColorStop(1, 'rgba(112,150,96,0)');
  ctx.fillStyle = hz; ctx.beginPath(); ctx.ellipse(bx, by - w * 2, w * 3, w * 6, 0, 0, Math.PI * 2); ctx.fill();
}
function drawReeds(t) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.lineCap = 'round';
  for (const r of reeds) {
    const sway = r.lean + 0.06 * Math.sin(t * 1.1 + r.ph + r.x * 6);
    const [bx, by] = toPx(r.x, r.y);
    const len = r.h * H, tx = bx + Math.sin(sway) * len, ty = by - Math.cos(sway) * len;
    const cx = bx + Math.sin(sway * 0.4) * len * 0.5, cy = by - len * 0.55;
    blade(bx, by, cx, cy, tx, ty, r.w);
    if (r.cat) {                                         // cattail: brown pod near the tip
      const u = 0.78, ix = (1 - u) ** 2 * bx + 2 * (1 - u) * u * cx + u * u * tx, iy = (1 - u) ** 2 * by + 2 * (1 - u) * u * cy + u * u * ty;
      ctx.save(); ctx.translate(ix, iy); ctx.rotate(Math.atan2(ty - cy, tx - cx) + Math.PI / 2);
      // soft-edged pod: a round radial gradient, stretched into an oval with scale().
      // Solid brown in the middle, fading out well past the old hard edge = blurred.
      ctx.scale(1, 2.7);
      const R = 5.4;                                    // bigger R + earlier fade = blurrier
      const pod = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
      pod.addColorStop(0, 'rgba(110,77,56,.95)'); pod.addColorStop(0.25, 'rgba(110,77,56,.8)'); pod.addColorStop(1, 'rgba(110,77,56,0)');
      ctx.fillStyle = pod; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
  }
}

  return {
    resize(w, h, d, p) { W = w; H = h; dpr = d; pond = p; makeReeds(); },
    draw: drawReeds
  };
}
