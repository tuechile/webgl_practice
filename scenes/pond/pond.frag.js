// The pond's fragment shader: water, ripples, bread, ducks, pond edge, grain.
// Shared helpers (noise, shapes) come from js/lib/glsl.js.
import { NOISE, SDF, VORONOI } from '../../js/lib/glsl.js';

export default `#version 300 es
precision highp float;

uniform vec2  u_res;      // canvas size (px)
uniform float u_time;     // seconds
uniform float u_view;     // 0 final, 1 noise, 2 mask, 3 ducks SDF, 4 no grain
uniform vec3  u_bg;       // page color around the pond
uniform vec2  u_pond;     // pond half-size
uniform vec4  u_duck[32]; // x, y, heading (radians), speed 0..1
uniform float u_kind[32]; // 0 = white duck, 1 = mallard
uniform int   u_count;    // how many ducks are on the pond
uniform vec3  u_drop[12]; // ripple rings: x, y, time each started
uniform vec3  u_food[12]; // bread crumbs: center x, y, 1 if any bits are left
uniform vec4  u_bits[96]; // 8 bits per crumb: x, y, size, opacity (0 = eaten)
uniform float u_water;    // water style: 0 calm, 1 ripple lines, 2 caustics, 3 streaks, 4 marbled
out vec4 outColor;

// ---------- shared helpers ----------
${NOISE}
${SDF}
${VORONOI}

// ---------- duck shapes (duck space: +x is forward) ----------
float duckBody(vec2 q) {                    // duck space: +x is forward
  return smin(sdEllipse(q - vec2(-0.004, 0.0), vec2(0.034, 0.023)), length(q - vec2(0.03, 0.0)) - 0.0125, 0.012);
}
// one webbed foot in duck space. side = +1 left, -1 right. The ankle hides under the body;
// the wide webbed end pokes out behind, swinging back and forth around the ankle.
float duckFoot(vec2 lq, float side, float swing) {
  vec2 q  = lq - vec2(-0.006, side * 0.015);            // ankle, just inside the body's edge
  float a = 0.55 + swing;                                 // angle away from straight back
  vec2 fd = vec2(-cos(a), side * sin(a));                 // direction the foot points (back + outward)
  vec2 fq = vec2(dot(q, fd), dot(q, vec2(-fd.y, fd.x)));  // into the foot's own frame
  return sdTri(fq, vec2(0.0), vec2(0.019, -0.007), vec2(0.019, 0.007));
}
vec2 toDuck(vec2 v, float a) { vec2 f = vec2(cos(a), sin(a)); return vec2(dot(v, f), dot(v, vec2(-f.y, f.x))); }

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;   // centered, y in -0.5..0.5
  float t = u_time;
  float aa = 1.5 / u_res.y;

  // 0. SHORE DISTANCE (used for depth and, later, the pond mask)
  float edge  = sdRoundBox(p, u_pond, 0.07) + (fbm(p * 9.0) - 0.5) * 0.025;
  // depth uses a much rounder box, so the gradient has no hard diagonal creases at the corners
  float depth = smoothstep(0.0, 0.2, -(sdRoundBox(p, u_pond, 0.28) + (fbm(p * 9.0) - 0.5) * 0.025));   // 0 shore, 1 middle

  // 1. WATER: pick a style. All start from "lighter near the shore, deeper in the middle".
  vec3 deep = vec3(0.12, 0.27, 0.45), shallow = vec3(0.30, 0.49, 0.63);
  vec3 col = mix(shallow, deep, depth);
  float n = depth;                                           // what the "Noise" view shows

  if (u_water < 0.5) {
    // CALM: just a slow, very low-contrast drift on top of the depth gradient
    n = fbm(p * 1.6 + vec2(t * 0.015, -t * 0.01));
    col *= 0.9 + 0.2 * n;
  } else if (u_water < 1.5) {
    // RIPPLE LINES: contour lines of slow noise, like a hand-drawn illustration
    vec2 lp = p * 1.6 + vec2(t * 0.02, t * 0.01);
    n = 0.65 * noise(lp) + 0.35 * noise(lp * 2.1 + 7.3);   // only 2 octaves: smooth, flowing contours
    float f = n * 7.0;
    float lw = fwidth(f);                                    // keeps lines ~1px wide at any zoom
    float line = 1.0 - smoothstep(0.0, lw * 1.5, abs(fract(f) - 0.5) - 0.01);
    col = mix(col, shallow * 1.2, line * 0.28 * (0.4 + 0.6 * depth));
  } else if (u_water < 2.5) {
    // CAUSTICS: two layers of drifting Voronoi borders = sunlight dancing on the bottom
    vec2 wp = p * 6.0 + (vec2(fbm(p * 2.0 + t * 0.05), fbm(p * 2.0 - t * 0.05)) - 0.5) * 1.5;
    vec2 v1 = voronoi(wp, t * 0.6), v2 = voronoi(wp * 1.7 + 3.1, t * 0.8);
    // exp() falloff instead of a hard band: bright on the border, fading softly into the cell = blurred light
    n = exp(-(v1.y - v1.x) * 2.2) * 0.85 + exp(-(v2.y - v2.x) * 3.0) * 0.1;   // smaller numbers = blurrier
    n = smoothstep(0.35, 1.0, n);                                             // drop the faint haze inside cells
    col += vec3(0.55, 0.75, 0.85) * n * 0.075 * (0.3 + 0.7 * depth);       // brightness / opacity of the light
  } else if (u_water < 3.5) {
    // STREAKS: noise stretched sideways, like reflections on still water
    n = fbm(vec2(p.x * 1.5 + t * 0.03, p.y * 12.0));
    col = mix(col, shallow * 1.1, smoothstep(0.45, 0.8, n) * 0.5);
  } else {
    // MARBLED (the original): domain-warped fbm, noise feeding noise
    vec2 w = p * 2.2;
    vec2 q = vec2(fbm(w + vec2(0.0, t * 0.04)), fbm(w + vec2(5.2, 1.3) - t * 0.03));
    n = fbm(w + 1.7 * q + vec2(t * 0.02, 0.0));
    col = mix(deep, shallow, smoothstep(0.32, 0.72, n));
  }

  // 2. RIPPLES: rings around swimming ducks + one ring from the bread
  float rip = 0.0;
  for (int i = 0; i < 32; i++) {
    if (i >= u_count) break;
    vec2 dv = p - u_duck[i].xy;
    if (dot(dv, dv) > 0.12) continue;                                        // far away: ripple has faded anyway
    float r = length(dv);
    // wobble the radius so the rings aren't perfect circles: a few slow lumps around the angle + a little noise
    float ang = atan(dv.y, dv.x);
    float away = max(r - 0.04, 0.0);                                         // distance past the duck's edge
    // flower-shaped rings: round, with 12 small even petals that slowly turn
    float rw = r + 0.003 * sin(ang * 12.0 + t * 0.8 + float(i) * 1.3);
    // ring spacing shrinks with distance: the wave's frequency grows as it travels out.
    // d(phase)/dr = 120 + 2*900*aw, so gaps go from ~0.05 near the duck to ~0.016 far out
    float aw = max(rw - 0.04, 0.0);
    float crest = 0.5 + 0.5 * sin(rw * 120.0 + aw * aw * 900.0 - t * 5.0);
    float ring = pow(crest, 1.0 + away * 14.0);                               // low power = soft, blurry rings (still a bit thinner further away)
    float fade = exp(-away * 11.0) * smoothstep(0.03, 0.05, r);              // fades slowly = more rings visible (~6)
    rip += (0.6 + 0.4 * u_duck[i].w) * 1.6 * ring * fade;                   // a bit stronger while swimming fast
  }
  float drop = 0.0;
  for (int i = 0; i < 12; i++) {                                           // one growing ring per splash
    float age = t - u_drop[i].z;
    if (age > 0.0 && age < 4.0) {
      vec2 dv = p - u_drop[i].xy; float a = atan(dv.y, dv.x);
      float r = length(dv) + 0.004 * sin(a * 14.0 + float(i) * 1.7) * min(age * 2.0, 1.0);   // flowery ring
      // a leading ring with a train of smaller rings following it inward (like a real splash)
      float lead = age * 0.12 - r;                                                        // > 0 behind the front
      float env = smoothstep(-0.008, 0.0, lead) * exp(-max(lead, 0.0) * 16.0);            // only behind the front, fading inward
      float r0 = age * 0.12;                                                              // where the front is
      // same idea for the splash: frequency grows with radius, so the outer rings sit closer together
      float rings = pow(0.5 + 0.5 * cos(lead * 110.0 + (r0 * r0 - r * r) * 700.0), 1.2 + age * 2.0);
      drop += env * rings * exp(-age * 1.2);
    }
  }
  col += rip * 0.012 + drop * 0.025;   // ripple opacity

  // 2b. CLOUD REFLECTIONS: big soft fbm shapes drifting slowly with the wind, a bit stretched
  //     sideways. The ripples nudge where we look them up, so the reflection shivers where ducks swim.
  vec2 cp = p * vec2(1.3, 2.0) + vec2(t * 0.012, t * 0.004) + (rip + drop) * 0.004;
  float cl = fbm(cp) + 0.35 * fbm(cp * 2.7 + 11.0);
  float cloud = smoothstep(0.58, 0.95, cl);                                 // only the puffiest parts
  col = mix(col, vec3(0.86, 0.91, 0.96), cloud * 0.15);                    // pale sky, very faint

  // 3. BREAD
  // A crumb is a loose cluster of 8 soggy bits. JS decides where each bit is and fades it out
  // when a duck bites it; the shader just draws each bit as a Gaussian blob (exp(-d²/s²)): no edge, soft falloff.
  for (int i = 0; i < 12; i++) {
    if (u_food[i].z < 0.5 || length(p - u_food[i].xy) > 0.09) continue;   // skip empty slots and far-away crumbs (fast)
    float cover = 0.0;
    for (int j = 0; j < 8; j++) {
      vec4 B = u_bits[i * 8 + j];
      if (B.w <= 0.0) continue;
      vec2 c = B.xy + 0.002 * vec2(sin(t * 0.7 + float(j)), cos(t * 0.6 + float(j) * 1.3));   // tiny drift
      vec2 dq = p - c;
      cover += B.w * exp(-dot(dq, dq) / (B.z * B.z));                     // add up: overlaps melt into one smudge
    }
    col = mix(col, vec3(0.62, 0.52, 0.38), min(cover, 0.6));             // muted, see-through brown
  }

  // 4. DUCKS: shadow, tail, body, beak
  float duckD = 1e3;
  for (int i = 0; i < 32; i++) {
    if (i >= u_count) break;
    vec4 D = u_duck[i];
    vec2 v = p - D.xy;
    if (dot(v, v) > 0.006) continue;                                         // pixel nowhere near this duck: skip (fast)
    bool mallard = u_kind[i] > 0.5;
    vec2 lq = toDuck(v, D.z);
    vec2 sq = toDuck(v - vec2(0.006, -0.008), D.z);
    col *= 1.0 - 0.35 * (1.0 - smoothstep(-0.004, 0.012, duckBody(sq)));          // soft shadow

    float tail = sdEllipse(lq - vec2(-0.038, 0.0), vec2(0.009, 0.006));
    float body = duckBody(lq);
    float beak = sdEllipse(lq - vec2(0.045, 0.0), vec2(0.0085, 0.0062));

    vec3 white = vec3(0.96, 0.95, 0.93) * (0.86 + 0.14 * smoothstep(-0.03, 0.03, dot(v, vec2(-0.707, 0.707))));  // white duck
    // wing folds, drawn like the reed blades: wide and soft at the shoulder, tapering to a point at the tail
    float wu = clamp((0.016 - lq.x) / 0.05, 0.0, 1.0);            // 0 at the shoulder -> 1 at the tip
    float wy = 0.0115 - 0.004 * wu * wu;                           // the line curves in with the body
    float hw = 0.003 * pow(1.0 - wu, 1.3) + 0.0002;                // half-width: wide -> hair-thin
    float wing = 1.0 - smoothstep(hw * 0.3, hw * 1.6, abs(abs(lq.y) - wy));   // soft edges, softest where it's widest
    wing *= smoothstep(0.0, 0.3, wu) * step(lq.x, 0.016) * step(-0.034, lq.x); // fade in at the wide end, like the reed roots
    // wing shading: a soft gradient that gets darker grey toward the outer edge of each wing (low opacity)
    float wingArea = smoothstep(-0.038, -0.022, lq.x) * (1.0 - smoothstep(0.008, 0.02, lq.x));   // shoulder -> tail
    float wingShade = smoothstep(0.003, 0.024, abs(lq.y)) * wingArea;                              // 0 on the spine -> 1 at the edge
    white *= 1.0 - 0.2 * wing;
    white = mix(white, vec3(0.55, 0.56, 0.58), 0.22 * wingShade);
    // head shadow on the body: the head's circle, nudged away from the light (down-right on screen),
    // only where it lands on the body, not on the head itself
    vec2 hq = toDuck(v - vec2(0.005, -0.006), D.z);
    float headShadow = 1.0 - smoothstep(-0.005, 0.007, length(hq - vec2(0.03, 0.0)) - 0.0125);
    headShadow *= smoothstep(-0.001, 0.004, length(lq - vec2(0.03, 0.0)) - 0.0125);
    white *= 1.0 - 0.2 * headShadow;
    float light = 0.86 + 0.14 * smoothstep(-0.03, 0.03, dot(v, vec2(-0.707, 0.707)));

    vec3 bodyCol = white, beakCol = vec3(0.95, 0.66, 0.20), tailCol = vec3(0.42, 0.43, 0.45);
    if (mallard) {
      // MALLARD from above: grey body, brown-grey folded wings, chestnut chest, green head, white neck ring
      float headD = length(lq - vec2(0.03, 0.0)) - 0.0125;
      vec3 m = vec3(0.70, 0.69, 0.66);                                                   // grey flanks
      float wings = (1.0 - smoothstep(0.011, 0.016, abs(lq.y))) * (1.0 - smoothstep(0.004, 0.012, lq.x));
      m = mix(m, vec3(0.52, 0.52, 0.53), wings);                                        // darker grey back
      m = mix(m, vec3(0.93, 0.93, 0.90), 1.0 - smoothstep(0.0011, 0.0024, abs(lq.x - 0.0175)));  // white neck ring
      vec3 green = mix(vec3(0.10, 0.30, 0.20), vec3(0.20, 0.48, 0.34), smoothstep(-0.01, 0.01, lq.y + lq.x - 0.03)); // a bit of shine
      m = mix(m, green, 1.0 - smoothstep(-aa, aa, headD));
      m *= 1.0 - 0.25 * wing;
      m = mix(m, vec3(0.30, 0.30, 0.31), 0.22 * wingShade);
      bodyCol = m * light;
      beakCol = vec3(0.86, 0.78, 0.32);                                                  // yellow-olive bill
      tailCol = vec3(0.12, 0.12, 0.13);                                                  // black curl
    }

    col = mix(col, tailCol, 1.0 - smoothstep(-aa, aa, tail));

    // FEET: drawn before the body, so the body hides the ankles. They paddle in turns (opposite phase)
    // at the same rate the ripple rings travel (t * 5.0), so each stroke pushes out a ring.
    // Bigger strokes when swimming fast (D.w), lazy little ones when drifting.
    float stroke = (0.18 + 0.22 * D.w);
    float fL = duckFoot(lq,  1.0, stroke * sin(t * 5.0 + float(i) * 1.1));
    float fR = duckFoot(lq, -1.0, stroke * sin(t * 5.0 + float(i) * 1.1 + 3.1416));
    float feet = min(fL, fR);
    vec3 orange = vec3(0.90, 0.58, 0.20);
    col = mix(col, mix(col, orange, 0.85), 1.0 - smoothstep(-aa * 1.5, aa * 1.5, feet));   // a touch of water over them

    col = mix(col, bodyCol, 1.0 - smoothstep(-aa, aa, body));
    col = mix(col, beakCol, 1.0 - smoothstep(-aa, aa, beak));
    if (!mallard) {
      // thin outline just OUTSIDE the white duck's silhouette (body + head + tail + beak), colour #13191e
      float outer = min(min(body, tail), beak);
      float ow = max(2.0 / u_res.y, 0.0024);                             // thin: about 1–1.5 screen pixels
      float ring = smoothstep(-aa * 0.5, aa * 0.5, outer) * (1.0 - smoothstep(ow, ow + aa, outer));
      col = mix(col, vec3(0.073, 0.097, 0.117), 0.85 * ring);
    }
    duckD = min(duckD, min(min(body, beak), feet));
  }

  // 5. POND MASK: everything above, ducks included, only shows on the water.
  //    A duck that swims past the shore slips out of view under the edge.
  float mask = 1.0 - smoothstep(-0.02, 0.012, edge);
  vec3 c = mix(u_bg, col, mask);

  // 6. GRAIN: one random value per pixel, stronger on the water
  float g = hash(gl_FragCoord.xy) - 0.5;
  if (u_view != 4.0) c += g * mix(0.008, 0.035, mask);

  // debug views
  if (u_view == 1.0) c = vec3(n);
  if (u_view == 2.0) c = vec3(mask);
  if (u_view == 3.0) {
    vec3 k = duckD > 0.0 ? vec3(0.95, 0.68, 0.40) : vec3(0.35, 0.62, 0.90);
    k *= 0.8 + 0.2 * cos(duckD * 300.0);
    c = mix(k, vec3(1.0), 1.0 - smoothstep(0.0, 0.003, abs(duckD)));
  }
  outColor = vec4(c, 1.0);
}`;
