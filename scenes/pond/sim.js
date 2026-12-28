// Duck + bread simulation. Plain JS, no drawing: the scene reads the state and sends it to the shader.

export function createSim() {
  let pond = [0.5, 0.36], W = 1, H = 1;

const ducks = [[-0.25, 0.08, 0.1], [-0.12, 0.07, -0.2], [0.18, -0.15, 2.9]].map(([x, y, a]) => ({x, y, a, s: 0.5, kind: 0}));
const MAX_DUCKS = 16, SLOTS = 32;   // 16 swimming, plus room for ducks on their way out
const MAX = 12;
let crumbs = [];                                   // up to 12 floating at once; each has 8 bits
const drops = new Float32Array(MAX * 3).fill(-99);  // ring buffer of splashes for the shader
let dropI = 0;
const splash = (x, y, t) => { drops.set([x, y, t], dropI * 3); dropI = (dropI + 1) % MAX; };
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const BITE = 0.2;                                  // seconds per bite (200 ms)
const BEAK = 0.012;                                // how much fits in one bite: about the beak's length
function makeCrumb(x, y) {
  const bits = [];
  for (let j = 0; j < 8; j++) {
    const ang = Math.random() * Math.PI * 2, rad = 0.004 + Math.random() * 0.036;
    bits.push({x: x + Math.cos(ang) * rad, y: y + Math.sin(ang) * rad,
               s: 0.007 + Math.random() * 0.008, a: 0.22 + Math.random() * 0.2,
               state: 'float', t0: 0});      // float -> eating (fading for 200 ms) -> gone
  }
  return {x, y, bits};
}
const free = c => c.bits.filter(b => b.state === 'float');          // bits nobody is biting yet
function center(c) {                                               // aim for the middle of what's left
  const f = free(c); let x = 0, y = 0;
  for (const b of f) { x += b.x; y += b.y; }
  return [x / f.length, y / f.length];
}
function stepDucks(dt, t) {
  // finish bites: bits fade over 200 ms, then disappear; a crumb with no bits left is removed
  for (const c of crumbs) for (const b of c.bits) if (b.state === 'eating' && t - b.t0 >= BITE) b.state = 'gone';
  crumbs = crumbs.filter(c => c.bits.some(b => b.state !== 'gone'));

  ducks.forEach((d, i) => {
    if (d.leaving) {
      // swim out through the nearest shore and slip out of view under the pond's edge (the shader hides it)
      if (d.exit == null) {
        const toSide = pond[0] - Math.abs(d.x), toEnd = pond[1] - Math.abs(d.y);
        d.exit = toSide < toEnd ? (d.x < 0 ? Math.PI : 0) : (d.y < 0 ? -Math.PI / 2 : Math.PI / 2);
      }
      d.a += angDiff(d.exit, d.a) * Math.min(1, dt * 2.5);
      d.x += Math.cos(d.a) * 0.07 * dt; d.y += Math.sin(d.a) * 0.07 * dt;
      d.s += (1 - d.s) * Math.min(1, dt * 2);
      return;
    }
    const bx = d.x + Math.cos(d.a) * 0.045, by = d.y + Math.sin(d.a) * 0.045;   // beak tip
    if (d.biteUntil && t < d.biteUntil) {          // mid-bite: a little forward lunge (a peck) for 200 ms
      d.x += Math.cos(d.a) * 0.05 * dt; d.y += Math.sin(d.a) * 0.05 * dt;
      d.s += (0.3 - d.s) * Math.min(1, dt * 4);
      return;
    }
    d.biteUntil = 0;
    let want = d.a + 0.8 * Math.sin(t * 0.37 + i * 2.1) * dt * 2;    // lazy wandering
    let speed = 0.022;
    // each duck heads for the crumb closest to IT (only crumbs with bits nobody is already biting)
    // pick the crumb with the closest free bit, then steer the BEAK to that exact bit
    let target = null, tx = 0, ty = 0, best = Infinity;
    for (const c of crumbs) for (const b of free(c)) {
      const dd = Math.hypot(b.x - bx, b.y - by);
      if (dd < best) { best = dd; target = c; tx = b.x; ty = b.y; }
    }
    if (target) {
      want = Math.atan2(ty - d.y, tx - d.x);
      // a bit right under the duck's body can't be reached by the beak (it sits ~0.045 ahead):
      // back off a little, then turn around and come at it again
      const body = Math.hypot(tx - d.x, ty - d.y);
      if (body < 0.04) d.backoff = true; else if (body > 0.07) d.backoff = false;
      if (d.backoff) { want = Math.atan2(d.y - ty, d.x - tx); best = 1; }
      const off = Math.abs(angDiff(want, d.a));
      // far: swim fast. close: slow down so it doesn't overshoot. bit off to the side: nearly stop and turn on the spot
      speed = d.backoff ? 0.04 : Math.min(0.075, 0.015 + best * 1.6) * (off > 0.9 && best < 0.08 ? 0.25 : 1);
    } else d.backoff = false;
    const mx = pond[0] - 0.1, my = pond[1] - 0.08;
    if (!target) {
      // personal space: with no food around, swim away from the nearest duck if it's too close
      let near = null, nd = Infinity;
      for (const o of ducks) if (o !== d) { const dd = Math.hypot(o.x - d.x, o.y - d.y); if (dd < nd) { nd = dd; near = o; } }
      if (near && nd < 0.16) { want = Math.atan2(d.y - near.y, d.x - near.x); speed = 0.035; }
      if (Math.abs(d.x) > mx || Math.abs(d.y) > my) want = Math.atan2(-d.y, -d.x);   // turn back from the shore
    }
    d.a += angDiff(want, d.a) * Math.min(1, dt * (target ? (best < 0.08 ? 6 : 3) : 1.2));   // turn faster when food is right there
    d.x += Math.cos(d.a) * speed * dt; d.y += Math.sin(d.a) * speed * dt;
    d.x = Math.max(-pond[0] + 0.05, Math.min(pond[0] - 0.05, d.x)); d.y = Math.max(-pond[1] + 0.05, Math.min(pond[1] - 0.05, d.y));
    d.s += ((target || speed > 0.03 ? 1 : 0.45) - d.s) * Math.min(1, dt * 2);

    // BITE: when the beak touches a free bit, eat only what fits in the beak: every bit within one
    // beak-size (BEAK) of the beak tip (and always at least the one it touched). Those bits fade out
    // over 200 ms while the duck pauses; the rest of the crumb stays for the next bite.
    if (target) {
      const f = free(target).map(b => [b, Math.hypot(b.x - bx, b.y - by)]).sort((p, q) => p[1] - q[1]);
      if (f.length && f[0][1] < 0.022) {
        const bite = f.filter(([b, dd], k) => k === 0 || dd < BEAK).map(([b]) => b);
        for (const b of bite) { b.state = 'eating'; b.t0 = t; }
        d.biteUntil = t + BITE;
        splash(bx, by, t);
      }
    }
  });
  // gone past the shore (fully hidden by the pond mask): remove
  for (let i = ducks.length - 1; i >= 0; i--) {
    const d = ducks[i];
    if (d.leaving && (Math.abs(d.x) > pond[0] + 0.07 || Math.abs(d.y) > pond[1] + 0.07)) ducks.splice(i, 1);
  }
  for (let i = 0; i < ducks.length; i++) for (let j = i + 1; j < ducks.length; j++) {   // don't overlap
    const a = ducks[i], b = ducks[j], dx = b.x - a.x, dy = b.y - a.y, dd = Math.hypot(dx, dy) || 1;
    if (dd < 0.085) { const push = (0.085 - dd) * 0.5; a.x -= dx / dd * push; a.y -= dy / dd * push; b.x += dx / dd * push; b.y += dy / dd * push; }
  }
}

function addDuck(kind, T) {
  // pond full? the oldest swimmer heads for the shore and swims out of view
  const staying = ducks.filter(d => !d.leaving);
  if (staying.length >= MAX_DUCKS) staying[0].leaving = true;   // pond full: the oldest swimmer swims off out of view
  const x = (Math.random() - 0.5) * Math.min(0.5, pond[0]), y = -pond[1] + 0.07;
  ducks.push({x, y, a: Math.PI / 2 + (Math.random() - 0.5) * 0.7, s: 1, kind});
  splash(x, y, T);
}

  // a tap on the water: drop a crumb (the oldest sinks if there are already 12)
  function dropCrumb(x, y, T) {
    if (Math.abs(x) > pond[0] - 0.06 || Math.abs(y) > pond[1] - 0.06) return false;
    if (crumbs.length >= MAX) crumbs.shift();
    crumbs.push(makeCrumb(x, y)); splash(x, y, T);
    return true;
  }

  function resize(w, h, p) {
    W = w; H = h; pond = p;
    for (const d of ducks) if (!d.leaving) {
      d.x = Math.max(-pond[0] + 0.1, Math.min(pond[0] - 0.1, d.x));
      d.y = Math.max(-pond[1] + 0.08, Math.min(pond[1] - 0.08, d.y));
    }
  }

  // pack everything the shader needs into typed arrays
  const duckBuf = new Float32Array(SLOTS * 4), kindBuf = new Float32Array(SLOTS),
        foodBuf = new Float32Array(MAX * 3), bitBuf = new Float32Array(MAX * 8 * 4);
  function upload(gl, U, T) {
    duckBuf.fill(0); kindBuf.fill(0);
    ducks.slice(0, SLOTS).forEach((d, i) => { duckBuf.set([d.x, d.y, d.a, d.s], i * 4); kindBuf[i] = d.kind; });
    gl.uniform4fv(U.u_duck, duckBuf);
    gl.uniform1fv(U.u_kind, kindBuf);
    gl.uniform1i(U.u_count, Math.min(ducks.length, SLOTS));
    gl.uniform3fv(U.u_drop, drops);
    foodBuf.fill(0); bitBuf.fill(0);
    crumbs.forEach((c, i) => {
      foodBuf.set([c.x, c.y, 1], i * 3);
      c.bits.forEach((b, j) => {
        const alpha = b.state === 'float' ? b.a : b.state === 'eating' ? b.a * Math.max(0, 1 - (T - b.t0) / BITE) : 0;
        bitBuf.set([b.x, b.y, b.s, alpha], (i * 8 + j) * 4);
      });
    });
    gl.uniform3fv(U.u_food, foodBuf);
    gl.uniform4fv(U.u_bits, bitBuf);
  }

  return { step: stepDucks, addDuck, dropCrumb, resize, upload };
}
