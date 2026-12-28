// Tiny WebGL2 helper: one canvas that runs one full-screen fragment shader.
//
//   const fx = createShaderCanvas(stage, FRAG);
//   fx.resize(W, H, dpr);          // when the stage changes size
//   gl.uniform1f(fx.U.u_time, t);  // set uniforms (every uniform in the shader is found automatically)
//   fx.draw();                     // each frame
//   fx.destroy();                  // when leaving the scene (frees the GPU context)

const VERT = `#version 300 es
in vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }`;

export function createShaderCanvas(parent, frag, { label = '' } = {}) {
  const canvas = document.createElement('canvas');
  if (label) canvas.setAttribute('aria-label', label);
  parent.append(canvas);
  const gl = canvas.getContext('webgl2');
  if (!gl) { canvas.remove(); return null; }

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, frag));
  gl.bindAttribLocation(prog, 0, 'a_pos');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);

  // one big triangle that covers the whole canvas
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  // find every uniform the shader declares: U.u_time, U.u_duck (arrays without the [0]), ...
  const U = {};
  const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const name = gl.getActiveUniform(prog, i).name.replace(/\[0\]$/, '');
    U[name] = gl.getUniformLocation(prog, name);
  }

  return {
    canvas, gl, U,
    resize(W, H, dpr) {
      canvas.width = Math.max(1, Math.round(W * dpr));
      canvas.height = Math.max(1, Math.round(H * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (U.u_res) gl.uniform2f(U.u_res, canvas.width, canvas.height);
    },
    draw() { gl.drawArrays(gl.TRIANGLES, 0, 3); },
    destroy() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      canvas.remove();
    }
  };
}

// Show a short note in the stage when WebGL2 isn't available.
export function noWebGL(parent) {
  const p = document.createElement('p');
  p.className = 'stage-note';
  p.textContent = 'WebGL2 is not available in this browser.';
  parent.append(p);
  return { resize() {}, frame() {}, destroy() { p.remove(); } };
}
