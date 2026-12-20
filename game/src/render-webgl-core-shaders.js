// Hand-written WebGL core: one lit, fogged, vertex-coloured shader for
// the whole world, a triangle-soup mesh builder with boxes, prisms,
// cylinders, cones and spheres, and small matrix helpers. No library.
const VERT = `
attribute vec3 aPos; attribute vec3 aNorm; attribute vec3 aCol; attribute float aGlow;
uniform mat4 uMVP; uniform mat4 uModel;
varying vec3 vCol; varying vec3 vNorm; varying vec3 vWorld; varying float vGlow;
void main(){
  vec4 w = uModel * vec4(aPos,1.0);
  vWorld = w.xyz; vCol = aCol; vGlow = aGlow;
  vNorm = normalize(mat3(uModel) * aNorm);
  gl_Position = uMVP * vec4(aPos,1.0);
}`;
const FRAG = `
precision mediump float;
varying vec3 vCol; varying vec3 vNorm; varying vec3 vWorld; varying float vGlow;
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSkyCol; uniform vec3 uHorizon;
uniform vec3 uCam; uniform float uFog; uniform float uTime; uniform float uFlash;
void main(){
  vec3 n = normalize(vNorm);
  float diff = max(dot(n, normalize(uSunDir)), 0.0);
  vec3 hemi = mix(vec3(0.42,0.4,0.38), mix(vec3(1.0), uSkyCol, 0.42), n.y*0.5+0.5);
  vec3 col = vCol * (hemi*0.58 + uSunCol*diff*1.08);
  // Sun glitter on glowing water and lit windows.
  float sparkle = step(0.965, fract(sin(dot(floor(vWorld.xz*0.55), vec2(12.9898,78.233)))*43758.5453 + uTime*0.35));
  float sparkleMask = step(0.4, vGlow) * step(vGlow, 0.8);
  col += vCol * vGlow * 0.62 + vCol * sparkle * sparkleMask * 0.9;
  float dist = length(vWorld - uCam);
  float f = 1.0 - exp(-dist * uFog);
  col = mix(col, uHorizon, clamp(f,0.0,0.92));
  col += uFlash * vec3(0.5,0.55,0.8);
  gl_FragColor = vec4(pow(col, vec3(0.92)), 1.0);
}`;
export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true });
  if (!gl) throw new Error('WebGL unavailable');
  const compile = (type, src) => {
    const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog); gl.useProgram(prog);
  const loc = {};
  for (const name of ['aPos', 'aNorm', 'aCol', 'aGlow']) loc[name] = gl.getAttribLocation(prog, name);
  for (const name of ['uMVP', 'uModel', 'uSunDir', 'uSunCol', 'uSkyCol', 'uHorizon', 'uCam', 'uFog', 'uTime', 'uFlash'])
    loc[name] = gl.getUniformLocation(prog, name);
  gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); // double-sided: rings, sails, domes
  const buffer = gl.createBuffer();
  return { gl, loc, buffer,
    upload(mesh) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.DYNAMIC_DRAW);
      const stride = 10 * 4;
      gl.enableVertexAttribArray(loc.aPos); gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(loc.aNorm); gl.vertexAttribPointer(loc.aNorm, 3, gl.FLOAT, false, stride, 12);
      gl.enableVertexAttribArray(loc.aCol); gl.vertexAttribPointer(loc.aCol, 3, gl.FLOAT, false, stride, 24);
      gl.enableVertexAttribArray(loc.aGlow); gl.vertexAttribPointer(loc.aGlow, 1, gl.FLOAT, false, stride, 36);
    },
    draw(mesh, model, viewProj, env) {
      this.upload(mesh);
      gl.uniformMatrix4fv(loc.uModel, false, model);
      gl.uniformMatrix4fv(loc.uMVP, false, multiply(viewProj, model));
      gl.uniform3fv(loc.uSunDir, env.sunDir); gl.uniform3fv(loc.uSunCol, env.sun);
      gl.uniform3fv(loc.uSkyCol, env.sky); gl.uniform3fv(loc.uHorizon, env.horizon);
      gl.uniform3fv(loc.uCam, env.cam); gl.uniform1f(loc.uFog, env.fog);
      gl.uniform1f(loc.uTime, env.time); gl.uniform1f(loc.uFlash, env.flash || 0);
      gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
    },
    clear(sky, horizon) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(horizon[0], horizon[1], horizon[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    } };
}
// ---- matrices (column-major, like WebGL) ----
export const identity = () => new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
export function multiply(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = s;
  }
  return o;
}
export function perspective(fovDeg, aspect, near, far) {
  const f = 1 / Math.tan(fovDeg * Math.PI / 360), o = new Float32Array(16);
  o[0] = f / aspect; o[5] = f; o[10] = (far + near) / (near - far); o[11] = -1;
  o[14] = 2 * far * near / (near - far);
  return o;
}
export function lookAt(eye, target, up = [0, 1, 0]) {
  const z = norm3([eye[0] - target[0], eye[1] - target[1], eye[2] - target[2]]);
  const x = norm3(cross(up, z)), y = cross(z, x);
  const o = identity();
  o[0] = x[0]; o[4] = x[1]; o[8] = x[2];
  o[1] = y[0]; o[5] = y[1]; o[9] = y[2];
  o[2] = z[0]; o[6] = z[1]; o[10] = z[2];
  o[12] = -dot(x, eye); o[13] = -dot(y, eye); o[14] = -dot(z, eye);
  return o;
}
export const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
export const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
export const norm3 = (a) => { const l = Math.hypot(...a) || 1; return [a[0]/l, a[1]/l, a[2]/l]; };
export function modelMatrix(x, y, z, yaw = 0, pitch = 0, roll = 0, scale = 1) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  // R = Ry(yaw) * Rx(pitch) * Rz(roll); forward is -Z.
  const m = identity();
  m[0] = (cy*cr + sy*sp*sr) * scale; m[1] = (cp*sr) * scale; m[2] = (-sy*cr + cy*sp*sr) * scale;
  m[4] = (-cy*sr + sy*sp*cr) * scale; m[5] = (cp*cr) * scale; m[6] = (sy*sr + cy*sp*cr) * scale;
  m[8] = (sy*cp) * scale; m[9] = (-sp) * scale; m[10] = (cy*cp) * scale;
  m[12] = x; m[13] = y; m[14] = z;
  return m;
}
// ---- mesh builder ----
export class MeshBuilder {
  constructor() { this.verts = []; }
  tri(a, b, c, color, glow = 0) {
    const n = norm3(cross([b[0]-a[0], b[1]-a[1], b[2]-a[2]], [c[0]-a[0], c[1]-a[1], c[2]-a[2]]));
    for (const p of [a, b, c]) this.verts.push(p[0], p[1], p[2], n[0], n[1], n[2], color[0], color[1], color[2], glow);
  }
  quad(a, b, c, d, color, glow = 0) { this.tri(a, b, c, color, glow); this.tri(a, c, d, color, glow); }
  box(cx, cy, cz, w, h, d, color, glow = 0, yaw = 0) {
    const hw = w/2, hh = h/2, hd = d/2, cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
    const P = (x, y, z) => [cx + x*cyaw + z*syaw, cy + y, cz - x*syaw + z*cyaw];
    const c = [P(-hw,-hh,-hd),P(hw,-hh,-hd),P(hw,hh,-hd),P(-hw,hh,-hd),
               P(-hw,-hh,hd),P(hw,-hh,hd),P(hw,hh,hd),P(-hw,hh,hd)];
    const shade = (f) => [color[0]*f, color[1]*f, color[2]*f];
    this.quad(c[1],c[0],c[3],c[2],shade(0.92),glow); this.quad(c[4],c[5],c[6],c[7],shade(0.78),glow);
    this.quad(c[0],c[4],c[7],c[3],shade(0.85),glow); this.quad(c[5],c[1],c[2],c[6],shade(1.0),glow);
    this.quad(c[3],c[7],c[6],c[2],shade(1.12),glow); this.quad(c[4],c[0],c[1],c[5],shade(0.6),glow);
  }
  cylinder(cx, cy, cz, r0, r1, len, color, glow = 0, axis = 'z', seg = 10) {
    for (let i = 0; i < seg; i++) {
      const a0 = i/seg*Math.PI*2, a1 = (i+1)/seg*Math.PI*2;
      const ring = (r, t, a) => axis === 'z'
        ? [cx + Math.cos(a)*r, cy + Math.sin(a)*r, cz + t]
        : [cx + Math.cos(a)*r, cy + t, cz + Math.sin(a)*r];
      const shade = 0.82 + 0.3 * Math.max(0, Math.sin((a0+a1)/2));
      this.quad(ring(r0,-len/2,a0), ring(r0,-len/2,a1), ring(r1,len/2,a1), ring(r1,len/2,a0),
        [color[0]*shade, color[1]*shade, color[2]*shade], glow);
    }
  }
  cone(cx, cy, cz, r, h, color, glow = 0, seg = 8) {
    for (let i = 0; i < seg; i++) {
      const a0 = i/seg*Math.PI*2, a1 = (i+1)/seg*Math.PI*2;
      const shade = 0.8 + 0.35 * Math.max(0, Math.cos((a0+a1)/2));
      this.tri([cx+Math.cos(a1)*r, cy, cz+Math.sin(a1)*r],
               [cx+Math.cos(a0)*r, cy, cz+Math.sin(a0)*r], [cx, cy+h, cz],
               [color[0]*shade, color[1]*shade, color[2]*shade], glow);
    }
  }
  sphere(cx, cy, cz, r, color, glow = 0, squashY = 1, seg = 10) {
    for (let i = 0; i < seg; i++) for (let j = 0; j < seg/2; j++) {
      const p = (a, b) => [cx + Math.cos(a)*Math.cos(b)*r, cy + Math.sin(b)*r*squashY, cz + Math.sin(a)*Math.cos(b)*r];
      const a0 = i/seg*Math.PI*2, a1 = (i+1)/seg*Math.PI*2;
      const b0 = -Math.PI/2 + j/(seg/2)*Math.PI, b1 = -Math.PI/2 + (j+1)/(seg/2)*Math.PI;
      const shade = 0.85 + 0.3 * Math.max(0, Math.sin((b0+b1)/2));
      this.quad(p(a1,b0), p(a0,b0), p(a0,b1), p(a1,b1),
        [color[0]*shade, color[1]*shade, color[2]*shade], glow);
    }
  }
  build() { return { data: new Float32Array(this.verts), count: this.verts.length / 10 }; }
}
export const mixColor = (a, b, t) => [a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];
