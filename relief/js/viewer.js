// One stone, one view at a time (WebGL2). The tiles al (colour), nr (normals, size of the triangles) and hd (height, fine relief)
// share one lattice; whole.webp gives height and open sky of the whole view, for cast shadows and for turning the stone.
// Coordinates: millimetres, x to the right, y up, h towards the viewer. Coding: docs/layers.md.

const VS = `#version 300 es
in vec2 aPos;
uniform vec4 uRect; uniform vec4 uView; uniform vec2 uSize; uniform mat3 uRot; uniform int uTurn; uniform float uH0, uSpan;
uniform sampler2D uWhole; uniform vec4 uWRect; uniform vec2 uHm;
out vec2 vW; out float vH;
float hAt(vec2 w) {
  vec2 t = vec2((w.x - uWRect.x) / (uWRect.z - uWRect.x), (uWRect.y - w.y) / (uWRect.y - uWRect.w)) * vec2(textureSize(uWhole, 0)) - 0.5;
  ivec2 i = ivec2(floor(t)); vec2 f = t - vec2(i); float s = 0.0, k = 0.0;
  for (int b = 0; b < 2; b++) for (int a = 0; a < 2; a++) {
    vec3 q = texelFetch(uWhole, clamp(i + ivec2(a, b), ivec2(0), textureSize(uWhole, 0) - 1), 0).rgb; if (q.b < 0.002) continue;
    float g = (a == 1 ? f.x : 1.0 - f.x) * (b == 1 ? f.y : 1.0 - f.y) + 1e-4; s += g * (q.r * 65280.0 + q.g * 255.0) / 65535.0; k += g; }
  return k > 0.0 ? mix(uHm.x, uHm.y, s / k) : uHm.x;
}
void main() {
  vec2 w = vec2(mix(uRect.x, uRect.z, aPos.x), mix(uRect.y, uRect.w, aPos.y)); vW = w; vH = uTurn == 1 ? hAt(w) : 0.0;
  vec3 p = uTurn == 1 ? uRot * vec3(w - uView.xy, vH - uH0) : vec3(w - uView.xy, 0.0);
  gl_Position = vec4(2.0 * p.xy / uView.z / uSize, uTurn == 1 ? -p.z / uSpan : 0.0, 1.0);
}`;

const FS = `#version 300 es
precision highp float; precision highp int;
in vec2 vW; in float vH; out vec4 frag;
uniform sampler2D uAl, uNr, uHd, uWhole; uniform vec4 uTile, uWRect; uniform ivec2 uTS; uniform vec2 uHm;
uniform int uMode, uTurn, uShadow, uHasCol; uniform vec3 uL, uEye; uniform float uAmb, uGain, uRelief, uFine, uFineMax, uDetMax, uTexel;
float dec(float v) { float q = v * 2.0 - 1.0; if (abs(q) < 0.0045) return 0.0; return sign(q) * q * q; }
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 film(vec3 c) { c = max(c, 0.0); c = c * (1.0 + c / 3.2) / (1.0 + c * 0.62); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
vec3 div(float t) { vec3 lo = vec3(.08,.27,.58), mid = vec3(.93,.91,.86), hi = vec3(.70,.18,.10); return t < 0.0 ? mix(mid, lo, -t) : mix(mid, hi, t); }
vec3 height(float t) { return t < .5 ? mix(vec3(.03,.13,.33), vec3(.32,.55,.68), t * 2.0) : mix(vec3(.32,.55,.68), vec3(.98,.93,.74), t * 2.0 - 1.0); }
vec3 whole(vec2 w) {   // height, sky, known
  vec2 s = vec2(textureSize(uWhole, 0)), t = vec2((w.x - uWRect.x) / (uWRect.z - uWRect.x), (uWRect.y - w.y) / (uWRect.y - uWRect.w)) * s - 0.5;
  ivec2 i = ivec2(floor(t)); vec2 f = t - vec2(i); vec3 o = vec3(0.0);
  for (int b = 0; b < 2; b++) for (int a = 0; a < 2; a++) { ivec2 c = i + ivec2(a, b); if (c.x < 0 || c.y < 0 || c.x >= int(s.x) || c.y >= int(s.y)) continue;
    vec3 q = texelFetch(uWhole, c, 0).rgb; if (q.b < 0.002) continue; float g = (a == 1 ? f.x : 1.0 - f.x) * (b == 1 ? f.y : 1.0 - f.y); o += g * vec3(mix(uHm.x, uHm.y, (q.r * 65280.0 + q.g * 255.0) / 65535.0), q.b, 1.0); }
  return o.z > 0.0 ? vec3(o.xy / o.z, o.z) : vec3(0.0);
}
float lit(vec2 w, float h, vec3 n) {   // the way to the lamp over the relief of the whole stone: 1 free, 0 in shadow
  float step0 = (uWRect.z - uWRect.x) / float(textureSize(uWhole, 0).x), far = (uHm.y - h) / max(uL.z, 0.03), d = step0 * (1.3 + 0.6 * fract(52.9829 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711, 0.00584))))), open = 1.0;
  h += step0 * (0.7 + 1.2 * length(n.xy) / max(n.z, 0.25)) * 0.5;
  for (int i = 0; i < 190; i++) { if (d > far) break; vec3 p = whole(w + uL.xy * d); if (p.z > 0.4) open = min(open, 1.0 + (h + uL.z * d - p.x) / (0.02 * d + step0 * 0.8)); if (open <= 0.0) return 0.0; d = max(d * 1.03, d + step0 * 0.75); }
  return smoothstep(0.0, 1.0, clamp(open, 0.0, 1.0));
}
void main() {
  vec2 t = vec2((vW.x - uTile.x) / (uTile.z - uTile.x), (uTile.y - vW.y) / (uTile.y - uTile.w)) * vec2(uTS) - 0.5; ivec2 i = ivec2(floor(t)); vec2 f = t - vec2(i);
  vec3 al = vec3(0.0), nn = vec3(0.0); float h = 0.0, fi = 0.0, det = 0.0, k = 0.0;
  for (int b = 0; b < 2; b++) for (int a = 0; a < 2; a++) { ivec2 c = clamp(i + ivec2(a, b), ivec2(0), uTS - 1); vec3 q = texelFetch(uNr, c, 0).rgb; if (q.b < 0.002) continue;
    float g = (a == 1 ? f.x : 1.0 - f.x) * (b == 1 ? f.y : 1.0 - f.y); vec3 z = texelFetch(uHd, c, 0).rgb; vec2 m = vec2(dec(q.r), dec(q.g));
    al += g * lin(texelFetch(uAl, c, 0).rgb); nn += g * vec3(m, sqrt(max(1.0 - dot(m, m), 0.0))); h += g * mix(uHm.x, uHm.y, (z.r * 65280.0 + z.g * 255.0) / 65535.0); fi += g * dec(z.b); float e = (q.b * 255.0 - 1.0) / 252.0; det += g * e * e; k += g; }
  if (k < 0.5) discard; al /= k; nn /= k; h /= k; fi *= uFineMax / k; det *= uDetMax / k;
  if (uTurn == 1 && abs(h - vH) > 1.5 + 3.0 * uTexel) discard;          // skin across an edge of the stone is not stone
  vec3 n = normalize(vec3(nn.xy * uRelief, max(nn.z, 0.04))); float sky = whole(vW).y;
  if (uMode == 0) { frag = vec4(uHasCol == 1 ? pow(al * 1.25, vec3(1.0 / 2.2)) : vec3(.72), 1.0); return; }
  if (uMode == 4) { float s = 0.72 + 0.28 * clamp(dot(n, normalize(vec3(-.5, .5, .7))), 0.0, 1.0); frag = vec4(div(clamp(fi / uFine, -1.0, 1.0)) * s, 1.0); return; }
  if (uMode == 5) { frag = vec4(height(clamp((h - uHm.x) / (uHm.y - uHm.x), 0.0, 1.0)) * (0.5 + 0.6 * n.z * sky + 0.12 * dot(n, uL)), 1.0); return; }
  if (uMode == 6) { float e = clamp(sqrt(det / uDetMax), 0.0, 1.0); vec3 c = e < .5 ? mix(vec3(.93,.95,.97), vec3(.95,.76,.31), e * 2.0) : mix(vec3(.95,.76,.31), vec3(.62,.12,.10), e * 2.0 - 1.0); frag = vec4(c * (0.45 + 0.55 * clamp(dot(n, uL) * 1.2, 0.0, 1.0)), 1.0); return; }
  float d = max(dot(n, uL), 0.0); d *= smoothstep(0.0, 0.12, dot(nn, uL) + 0.06); if (uShadow == 1 && d > 0.0) d *= lit(vW, h, nn);
  vec3 base = uMode == 2 || uHasCol == 0 ? vec3(.40, .378, .335) : al; float amb = uAmb * (0.25 + 0.75 * sky * sky) * (0.75 + 0.25 * n.y);
  vec3 c = base * uGain * (amb * vec3(.86, .94, 1.08) * 1.6 + (1.0 - 0.5 * uAmb) * d * vec3(1.10, 1.0, .88) * 1.75);
  if (uMode == 3) { vec3 hv = normalize(uL + uEye); c = base * uGain * (amb * 1.2 + d * 0.7) + vec3(1.0, .97, .9) * pow(max(dot(n, hv), 0.0), 45.0) * 0.85 * smoothstep(0.0, 0.2, d); }
  frag = vec4(film(c), 1.0);
}`;

function program(gl) {
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, FS)); gl.bindAttribLocation(p, 0, 'aPos'); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u };
}

class Textures {
  constructor(gl, ready) { this.gl = gl; this.ready = ready; this.map = new Map(); this.queue = []; this.active = 0; this.frame = 0; }
  get(url) { const e = this.map.get(url); if (e) e.used = this.frame; return e && e.tex; }
  want(url, prio) { const e = this.map.get(url); if (e) { e.used = this.frame; return; } this.map.set(url, { used: this.frame }); this.queue.push({ url, prio }); }
  pump() {
    this.queue.sort((a, b) => a.prio - b.prio);
    while (this.active < 10 && this.queue.length) {
      const { url, prio } = this.queue.shift(), e = this.map.get(url); if (!e || e.tex) continue; if (prio >= 0 && e.used < this.frame - 2) { this.map.delete(url); continue; }
      this.active++;
      fetch(url).then((r) => r.ok ? r.blob() : Promise.reject(r.status)).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })).then((im) => {
        const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, im); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        im.close(); e.tex = t;
      }).catch(() => { e.failed = true; }).finally(() => { this.active--; this.ready(); this.pump(); });
    }
  }
  evict(max = 420) { if (this.map.size <= max) return; for (const [u, e] of [...this.map].filter((x) => x[1].tex && x[1].used < this.frame - 1).sort((a, b) => a[1].used - b[1].used)) { if (this.map.size <= max) break; this.gl.deleteTexture(e.tex); this.map.delete(u); } }
}

export class Stone {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: true }); if (!gl) throw new Error('This browser has no WebGL2.');
    this.canvas = canvas; this.gl = gl; this.prog = program(gl); this.cache = new Textures(gl, () => this.draw());
    this.flat = this.grid(1); this.fine = this.grid(256); this.view = { x: 0, y: 0, s: 1 }; this.turn = [0, 0];
    this.look = { mode: 1, L: [-0.55, 0.5, 0.45], amb: 0.22, gain: 1, relief: 1, fine: 0.5, shadow: true }; this.auto = true;
    new ResizeObserver(() => { if (this.auto) this.fit(); this.draw(); }).observe(canvas);
  }
  grid(n) {
    const gl = this.gl, v = [], x = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) v.push(i / n, j / n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; x.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); }
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(x), gl.STATIC_DRAW); gl.bindVertexArray(null); return { vao, n: x.length };
  }
  /** base: folder of the view; m: its entry in the list of the dial */
  show(base, m, version, keep) {
    this.base = base; this.m = m; this.q = '?v=' + version; const p = m.pixel; this.rect = [0, 0, m.width * p, -m.height * p]; if (!keep) { this.turn = [0, 0]; this.auto = true; this.fit(); }
    this.cache.want(this.whole = `${base}/whole.webp${this.q}`, -2); for (const k of ['al', 'nr', 'hd']) this.cache.want(this.url(k, 0, 0, 0), -1); this.heights(); this.draw();
  }
  async heights() {
    const u = this.whole; this.hz = null; const b = await fetch(u).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })); if (u !== this.whole) return;
    const c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); this.hz = { d: x.getImageData(0, 0, b.width, b.height).data, w: b.width, h: b.height }; if (this.onDraw) this.onDraw();
  }
  /** height (mm) of the stone at a place; null beside it */
  heightAt(x, y) {
    const z = this.hz; if (!z) return null; const i = Math.floor(x / (this.rect[2]) * z.w), j = Math.floor(y / this.rect[3] * z.h); if (i < 0 || j < 0 || i >= z.w || j >= z.h) return null;
    const k = 4 * (j * z.w + i); if (!z.d[k + 2]) return null; const [a, b] = this.m.height_mm; return a + (b - a) * (z.d[k] * 256 + z.d[k + 1]) / 65535;
  }
  url(k, l, c, r) { return `${this.base}/${k}/${l}/${c}_${r}.${k === 'al' ? 'jpg' : 'webp'}${this.q}`; }
  size() { return [Math.max(this.canvas.clientWidth, 1), Math.max(this.canvas.clientHeight, 1)]; }
  fit() { if (!this.m) return; const [w, h] = this.size(), W = this.rect[2], H = -this.rect[3]; this.view = { x: W / 2, y: -H / 2 + 0, s: Math.max(W / (w - 40), H / (h - 100)) }; this.auto = true; this.draw(); }
  world(px, py) { const [w, h] = this.size(); return [this.view.x + (px - w / 2) * this.view.s, this.view.y - (py - h / 2) * this.view.s]; }
  rot() { const [a, b] = this.turn, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); return [[ca, 0, sa], [sb * sa, cb, -sb * ca], [-cb * sa, sb, cb * ca]]; }
  h0() { return (this.m.height_mm[0] + this.m.height_mm[1]) / 2; }
  turned() { return this.turn[0] !== 0 || this.turn[1] !== 0; }
  screen(x, y, h) { const [w, hh] = this.size(), v = this.view; if (!this.turned()) return [w / 2 + (x - v.x) / v.s, hh / 2 - (y - v.y) / v.s]; const R = this.rot(), d = [x - v.x, y - v.y, (h ?? this.h0()) - this.h0()], q = R.map((r) => r[0] * d[0] + r[1] * d[1] + r[2] * d[2]); return [w / 2 + q[0] / v.s, hh / 2 - q[1] / v.s, q[2]]; }
  pan(dx, dy) { this.auto = false; this.view.x -= dx * this.view.s; this.view.y += dy * this.view.s; this.draw(); }
  zoom(px, py, f) { this.auto = false; const [x, y] = this.world(px, py), s = Math.min(Math.max(this.view.s * f, this.m.pixel / 14), Math.max(this.rect[2], -this.rect[3]) / 120), [w, h] = this.size(); this.view = { s, x: x - (px - w / 2) * s, y: y + (py - h / 2) * s }; this.draw(); }
  set(o) { Object.assign(this.look, o); this.draw(); }
  draw() { if (this.wait) return; this.wait = true; requestAnimationFrame(() => { this.wait = false; if (this.m) this.render(); }); }
  render() {
    const gl = this.gl, { p, u } = this.prog, m = this.m, dpr = Math.min(devicePixelRatio || 1, 2), [w, h] = this.size(), W = Math.round(w * dpr), H = Math.round(h * dpr); if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0.082, 0.18, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.cache.frame++;
    const whole = this.cache.get(this.whole), turned = this.turned(), lk = this.look; this.cache.want(this.whole, -2);
    if (whole) {
      if (turned) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST); gl.useProgram(p); const R = this.rot(), v = this.view, n = Math.hypot(...lk.L), g = turned ? this.fine : this.flat; gl.bindVertexArray(g.vao);
      gl.uniform4f(u.uView, v.x, v.y, v.s, 0); gl.uniform2f(u.uSize, w, h); gl.uniformMatrix3fv(u.uRot, false, [0, 1, 2].flatMap((c) => R.map((r) => r[c]))); gl.uniform1i(u.uTurn, turned ? 1 : 0); gl.uniform1f(u.uH0, this.h0()); gl.uniform1f(u.uSpan, 2 * Math.hypot(this.rect[2], this.rect[3], m.height_mm[1] - m.height_mm[0]));
      gl.uniform4f(u.uWRect, ...this.rect); gl.uniform2f(u.uHm, ...m.height_mm); gl.uniform1i(u.uMode, lk.mode); gl.uniform1i(u.uShadow, lk.shadow ? 1 : 0); gl.uniform1i(u.uHasCol, m.coloured ? 1 : 0); gl.uniform3f(u.uL, lk.L[0] / n, lk.L[1] / n, lk.L[2] / n); gl.uniform3f(u.uEye, ...R[2]);
      gl.uniform1f(u.uAmb, lk.amb); gl.uniform1f(u.uGain, lk.gain); gl.uniform1f(u.uRelief, lk.relief); gl.uniform1f(u.uFine, lk.fine); gl.uniform1f(u.uFineMax, m.fine_mm); gl.uniform1f(u.uDetMax, m.detail_mm);
      const bind = (i, t, n) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(n, i); }; bind(3, whole, u.uWhole);
      const T = m.tile, L = Math.max(0, m.levels.findIndex((l) => l.pixel <= v.s / dpr * 1.05) + 0 || (m.levels[0].pixel <= v.s / dpr ? 0 : m.levels.length - 1)), lv = m.levels[L], a = T * lv.pixel;
      const [x0, y1] = turned ? [0, 0] : this.world(0, 0), [x1, y0] = turned ? [this.rect[2], this.rect[3]] : this.world(w, h); this.texel = lv.pixel;
      for (let r = Math.max(0, Math.floor(-y1 / a)); r <= Math.min(lv.rows - 1, Math.floor(-y0 / a)); r++) for (let c = Math.max(0, Math.floor(x0 / a)); c <= Math.min(lv.cols - 1, Math.floor(x1 / a)); c++) {
        const rect = this.tile(L, c, r), mx = (rect[0] + rect[2]) / 2, my = (rect[1] + rect[3]) / 2, pr = Math.hypot(mx - v.x, my - v.y); for (const k of ['nr', 'hd', 'al']) this.cache.want(this.url(k, L, c, r), pr);
        for (let l = L; l >= 0; l--) { const q = m.levels[l], cc = Math.min(q.cols - 1, Math.floor(mx / (T * q.pixel))), rr = Math.min(q.rows - 1, Math.floor(-my / (T * q.pixel))), t = ['al', 'nr', 'hd'].map((k) => this.cache.get(this.url(k, l, cc, rr))); if (!t.every(Boolean)) continue;
          bind(0, t[0], u.uAl); bind(1, t[1], u.uNr); bind(2, t[2], u.uHd); gl.uniform4f(u.uTile, ...this.tile(l, cc, rr)); gl.uniform2i(u.uTS, Math.min(T, q.width - cc * T), Math.min(T, q.height - rr * T)); gl.uniform1f(u.uTexel, Math.max(q.pixel, m.whole_pixel)); gl.uniform4f(u.uRect, ...rect); gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); break; }
      }
      gl.bindVertexArray(null);
    }
    this.cache.pump(); this.cache.evict(); if (this.onDraw) this.onDraw();
  }
  tile(l, c, r) { const q = this.m.levels[l], T = this.m.tile, p = q.pixel, x = c * T * p, y = -r * T * p; return [x, y, x + Math.min(T, q.width - c * T) * p, y - Math.min(T, q.height - r * T) * p]; }
}
