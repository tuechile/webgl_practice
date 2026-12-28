// Starter shader: a soft blob that follows the pointer on the page's beige.
import { NOISE, SDF } from '../../js/lib/glsl.js';

export default `#version 300 es
precision highp float;
uniform vec2  u_res;    // canvas size (px), set by js/lib/gl.js
uniform float u_time;   // seconds
uniform vec2  u_mouse;  // pointer (px, 0,0 = bottom-left)
out vec4 outColor;

${NOISE}
${SDF}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;
  vec2 m = (u_mouse - 0.5 * u_res) / u_res.y;
  float d = smin(length(p - m) - 0.08, length(p - 0.2 * vec2(sin(u_time), cos(u_time * 0.7))) - 0.12, 0.15);
  vec3 bg  = vec3(0.949, 0.937, 0.914);
  vec3 ink = mix(vec3(0.17, 0.33, 0.50), vec3(0.30, 0.49, 0.63), fbm(p * 3.0 + u_time * 0.1));
  float aa = 1.5 / u_res.y;
  outColor = vec4(mix(bg, ink, 1.0 - smoothstep(-aa, aa, d)), 1.0);
}`;
