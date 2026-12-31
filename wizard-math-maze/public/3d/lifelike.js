// How things are made to look real, for every game: smooth shapes, and one shared material that knows cloth, hair, fur, skin, wood, metal and stone.
// Needs THREE. Used by animals/characters.js and wizards/wizards.js, so a change here shows in every figure in every game.
//
// Every part of a figure has a kind (see KINDS). The kind says how rough it is, how deep its grain is and which way the grain runs.
// The grain comes from one small picture that is made here once. The games pay two looks into it per dot, which is little.
const LIFE = (() => {
// kind: [roughness, metal, grain across, grain along, light and dark, depth, which grain (0 cloud, 1 strands, 2 fine), soft edge light, own light]
const KINDS = {
  plain:   [.72, 0, .9, .9, .10, .10, 0, .10, 0],
  skin:    [.55, 0, 1.3, 1.3, .10, .04, 0, .22, 0],
  wet:     [.34, 0, 1.1, 1.1, .16, .10, 0, .16, 0],
  scale:   [.50, 0, 1.2, 1.2, .24, .24, 0, .12, 0],
  cloth:   [.92, 0, 3.4, 3.4, .20, .22, 2, .20, 0],
  velvet:  [.82, 0, 1.5, 1.5, .24, .24, 0, .34, 0],
  hair:    [.56, 0, .62, .12, .30, .20, 1, .16, 0],
  fur:     [.88, 0, .80, 1.05, .30, .30, 1, .30, 0],
  feather: [.82, 0, .7, .8, .20, .26, 1, .26, 0],
  cloud:   [.95, 0, 1.6, 1.6, .22, .50, 0, .34, .05],
  metal:   [.28, .3, .8, .8, .16, .10, 0, .10, .04],
  wood:    [.78, 0, .55, .12, .60, .60, 1, .06, 0],
  stone:   [.95, 0, .9, .9, .55, .95, 0, .06, 0],
  leather: [.52, 0, 1.6, 1.6, .34, .34, 0, .08, 0],
  leaf:    [.62, 0, 1.1, 1.1, .42, .34, 0, .20, 0],
  eye:     [.08, 0, 0, 0, 0, 0, 0, 0, 0],
  gem:     [.10, 0, .7, .7, .22, 0, 0, .30, .24],
  fire:    [.50, 0, .7, .3, .30, .20, 1, .30, .42],
  spark:   [.30, .2, .9, .9, .16, .10, 0, .16, .26],
  glow:    [.60, 0, 0, 0, 0, 0, 0, 0, 1],
  food:    [.45, 0, 1.2, 1.2, .20, .16, 0, .14, 0],
};
const NAMES = Object.keys(KINDS), ID = Object.fromEntries(NAMES.map((n, i) => [n, i]));

// ---------- the grain ----------
// red: soft clouds. green: strands that run up and down. blue: fine cloth. It repeats without a seam
function grain(S = 256) {
  let q = 7; const R = () => (q = (q * 16807) % 2147483647) / 2147483647, d = new Uint8Array(S * S * 4);
  const layer = (nx, ny) => { const g = Array.from({ length: nx * ny }, R), s = t => t * t * (3 - 2 * t); return (x, y) => { const X = x / S * nx, Y = y / S * ny, i = Math.floor(X), j = Math.floor(Y), a = s(X - i), b = s(Y - j), at = (u, v) => g[(v % ny) * nx + u % nx]; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }; };
  const c = [[6, 6, .4], [13, 13, .28], [29, 29, .2], [61, 61, .12]].map(([a, b, w]) => [layer(a, b), w]), h = [[22, 3, .34], [51, 5, .36], [117, 9, .3]].map(([a, b, w]) => [layer(a, b), w]), f = layer(90, 90);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, sum = l => l.reduce((t, [n, w]) => t + n(x, y) * w, 0), wv = .5 + .25 * (Math.sin(x / S * 6.2832 * 40) * Math.sin(y / S * 6.2832 * 40)); d[i] = sum(c) * 255; d[i + 1] = sum(h) * 255; d[i + 2] = (wv * .65 + f(x, y) * .35) * 255; d[i + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapNearestFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const tex = { value: null };
// dress(material): gives a material the grain. opts: the same as for the material
function makeMaterial(opts = {}) {
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, side: THREE.DoubleSide, ...opts }); // a light kind of material on purpose: the full one makes a tablet work much harder and looks nearly the same
  m.onBeforeCompile = s => { s.uniforms.uGrain = tex; tex.value ||= grain(); s.uniforms.KA = { value: NAMES.map(n => new THREE.Vector4(...KINDS[n].slice(0, 4))) }; s.uniforms.KB = { value: NAMES.map(n => new THREE.Vector4(...KINDS[n].slice(4, 8))) }; s.uniforms.KL = { value: NAMES.map(n => KINDS[n][8]) };
    const K = (a, b) => NAMES.map(n => `vec4(${KINDS[n].slice(a, b).concat([0, 0, 0]).slice(0, 4).map(v => Number(v).toFixed(4)).join()})`).join();
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute float kind; attribute vec2 st; varying vec4 vA, vB; varying vec2 vS; varying float vL;
uniform vec4 KA[${NAMES.length}], KB[${NAMES.length}]; uniform float KL[${NAMES.length}];`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nint ki = int(kind + .5); vA = KA[ki]; vB = KB[ki]; vS = st * vA.zw; vL = KL[ki];');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain; varying vec4 vA, vB; varying vec2 vS; varying float vL; float hgt = 0.;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  { vec4 a = texture2D(uGrain, vS), b = texture2D(uGrain, vS * .23 + .37); float n = vB.z < .5 ? a.r : vB.z < 1.5 ? a.g : a.b; n = (n - .5) * 1.7; hgt = n * vB.y * .02; diffuseColor.rgb *= 1. + n * vB.x + (b.r - .5) * vB.x * .9; }`)
      .replace('#include <lights_phong_fragment>', '#include <lights_phong_fragment>\n{ float rr = max(.02, vA.x * vA.x); material.specularShininess = 2. / (rr * rr) - 2.; material.specularColor = mix(vec3(.04), diffuseColor.rgb, vA.y); material.diffuseColor *= 1. - vA.y; material.specularStrength = 1.; }')
      .replace('#include <normal_fragment_maps>', `{ vec3 sx = dFdx(vViewPosition), sy = dFdy(vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1); vec3 gr = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2); normal = normalize(abs(det) * normal + gr); }`)
      .replace('#include <emissivemap_fragment>', '{ float rim = 1. - abs(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += diffuseColor.rgb * (vL + rim * rim * rim * vB.w * 1.6); }');
  };
  return m;
}
const MAT = makeMaterial(), SMALL = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); // SMALL: for grass and flowers, too small for grain to show
// ground(): for lawns, paths and sand. Blades of grass where it is green, small grains where it is not. It takes the light simply, since it fills most of the screen
function ground(opts = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...opts });
  m.onBeforeCompile = s => { s.uniforms.uGrain = tex; tex.value ||= grain();
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvG = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uGrain; varying vec2 vG;').replace('#include <color_fragment>', `#include <color_fragment>
  { float green = smoothstep(1.02, 1.35, diffuseColor.g / (diffuseColor.r + .02)), far = texture2D(uGrain, vG * .043).r - .5; vec2 ab = texture2D(uGrain, vG * vec2(.47, .39) + far * .11).gb - .5; float a = ab.x, b = ab.y; diffuseColor.rgb *= 1. + mix(b * .34 + far * .16, a * .5 + b * .3 + far * .5, green); diffuseColor.r += green * far * .05; }`); };
  return m;
}

// ---------- small sums ----------
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const hue = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), clamp(t));
const mixc = (...c) => c.reduce((a, [h, t]) => a.lerp(new THREE.Color(h), clamp(t)), new THREE.Color(c[0][0]));
const two = f => [1, -1].flatMap(f);
// how fine the shapes are: 1 for pictures, .34 in a game
let Q = .34; const setFine = q => { const was = Q; Q = q; return was; };

// ---------- shapes ----------
// grid(): a surface from f(u, v). u goes round (closed) or across. du and dv: its size, so the grain is the same everywhere
function grid(f, nu, nv, { closed = true, fixed = false, size = [1, 1] } = {}) {
  if (!fixed) { nu = Math.max(6, Math.round(nu * Q)); nv = Math.max(2, Math.round(nv * Math.max(Q, .34))); }
  const pos = [], st = [], idx = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...f(i / nu, j / nv)); st.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('st', new THREE.Float32BufferAttribute(st, 2)); g.setIndex(idx); g.userData.size = [closed ? Math.max(1, Math.round(size[0])) : size[0], size[1]]; seam(g, nu, nv, closed); return g;
}
function seam(g, nu, nv, closed) { g.computeVertexNormals(); if (!closed) return; const n = g.attributes.normal, v = new THREE.Vector3(); for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } }
const spline = pts => new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), false, 'centripetal');
// lock(): a lock of hair, a sleeve or a branch along some points. ridge: how deep it is grooved, k: how many grooves, flat: squashes it
function lock(pts, radii, { n = 18, m = pts.length * 7, ridge = 0, k = 5, flat = 1, twist = 0 } = {}) {
  n = Math.max(6, Math.round(n * Q)); m = Math.max(4, Math.round(m * Math.max(Q, .4))); const c = spline(pts), fr = c.computeFrenetFrames(m), R = t => { const f = t * (radii.length - 1), i = Math.min(radii.length - 2, Math.floor(f)), q = f - i; return lerp(radii[i], radii[i + 1], q * q * (3 - 2 * q)); };
  const P = Array.from({ length: m + 1 }, (_, j) => c.getPoint(j / m)), big = Math.max(...radii);
  return grid((u, v) => { const j = Math.round(v * m), a = u * TAU + twist * v, r = R(v) * (1 + ridge * Math.sin(u * TAU * k + v * 2) * .6 + ridge * .4 * Math.sin(u * TAU * (k * 2 + 1) + 1)), N = fr.normals[j], B = fr.binormals[j], x = Math.cos(a) * r, y = Math.sin(a) * r * flat; return [P[j].x + N.x * x + B.x * y, P[j].y + N.y * x + B.y * y, P[j].z + N.z * x + B.z * y]; }, n, m, { fixed: true, size: [Math.max(1, big * TAU * 1.2), c.getLength()] });
}
const ball = (rx, ry = rx, rz = rx, n = 24) => grid((u, v) => { const a = -u * TAU, b = v * Math.PI; return [Math.sin(a) * Math.sin(b) * rx, Math.cos(b) * ry, Math.cos(a) * Math.sin(b) * rz]; }, n, Math.round(n * .7), { size: [Math.max(1, (rx + rz) * 3), ry * 3] });
// gown(): cloth that hangs round the body. prof: [height, radius] from the hem up. fold(a, v): how far it stands out at angle a
function gown(prof, { fold = () => 0, squash = .8, n = 150, m = 60, z = () => 0, from = 0, to = 1 } = {}) {
  const c = new THREE.CatmullRomCurve3(prof.map(([y, r]) => new THREE.Vector3(r, y, 0)), false, 'centripetal'), big = Math.max(...prof.map(p => p[1]));
  return grid((u, v) => { const p = c.getPoint(1 - v), a = (from + (to - from) * u) * TAU, r = p.x * (1 + fold(a, 1 - v)); return [Math.sin(a) * r, p.y, Math.cos(a) * r * squash + z(p.y, a)]; }, n, m, { closed: to - from === 1, size: [big * 6 * (to - from), Math.abs(prof[prof.length - 1][0] - prof[0][0]) + .05] });
}
// smooth(): any other shape. Round parts turn smooth and real corners stay sharp. Also lays the grain round it, up and down
const done = new WeakMap();
function smooth(g0) {
  if (g0.attributes.st && g0.attributes.normal) return g0; if (done.has(g0)) return done.get(g0);
  const g = g0.index ? g0.toNonIndexed() : g0.clone(), p = g.attributes.position, n = p.count, face = [], at = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const key = i => Math.round(p.getX(i) * 5e3) + ',' + Math.round(p.getY(i) * 5e3) + ',' + Math.round(p.getZ(i) * 5e3), keys = [];
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); const f = b.clone().cross(c), l = f.length(), e = { f, u: l > 1e-12 ? f.clone().divideScalar(l) : f }; face.push(e); for (let j = 0; j < 3; j++) { const k = keys[i + j] = key(i + j); (at.get(k) || at.set(k, []).get(k)).push(e); } }
  const nor = new Float32Array(n * 3), st = new Float32Array(n * 2), s = new THREE.Vector3(); g.computeBoundingBox(); const bb = g.boundingBox, cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, r = Math.max(.02, (bb.max.x - bb.min.x + bb.max.z - bb.min.z) / 4), turns = Math.max(1, Math.round(r * 6));
  for (let i = 0; i < n; i++) { const f = face[i / 3 | 0]; s.set(0, 0, 0); for (const q of at.get(keys[i])) if (q.u.dot(f.u) > .6) s.add(q.f); s.normalize(); nor[i * 3] = s.x; nor[i * 3 + 1] = s.y; nor[i * 3 + 2] = s.z; st[i * 2] = Math.atan2(p.getX(i) - cx, p.getZ(i) - cz) / TAU; st[i * 2 + 1] = p.getY(i); }
  for (let i = 0; i < n; i += 3) { const u0 = st[i * 2]; for (let j = 1; j < 3; j++) { const d = st[(i + j) * 2] - u0; st[(i + j) * 2] -= Math.round(d); } for (let j = 0; j < 3; j++) st[(i + j) * 2] *= turns; }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('st', new THREE.BufferAttribute(st, 2)); g.deleteAttribute('uv'); done.set(g0, g); return g;
}
// melt(): round lumps that grow into each other, so that a body is one soft shape and not a pile of balls.
// parts: [[half width, half height, half length], colour, [x, y, z], [turns], how softly it joins]. h: the size of one step, smaller is finer. shade(colour, x, y, z, normal): the last word on the colour
function melt(parts, { h = .1, k = .12, shade = coat } = {}) {
  h *= Q > .6 ? .42 : 1; const v = new THREE.Vector3(), P = parts.map(([r, c, p = [0, 0, 0], t = [0, 0, 0], s = k]) => { const M = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...t)), new THREE.Vector3(1, 1, 1)); return { r, c: new THREE.Color(c), I: M.clone().invert().elements, M, s, p }; });
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const q of P) { const e = q.M.elements; for (let i = 0; i < 3; i++) { const w = Math.hypot(e[i] * q.r[0], e[i + 4] * q.r[1], e[i + 8] * q.r[2]) + h * 1.5 + q.s * .3; lo[i] = Math.min(lo[i], q.p[i] - w); hi[i] = Math.max(hi[i], q.p[i] + w); } }
  const one = (q, x, y, z) => { const I = q.I, r = q.r, a = I[0] * x + I[4] * y + I[8] * z + I[12], b = I[1] * x + I[5] * y + I[9] * z + I[13], c = I[2] * x + I[6] * y + I[10] * z + I[14], u = a / r[0], v = b / r[1], w = c / r[2], k0 = Math.sqrt(u * u + v * v + w * w), U = u / r[0], V = v / r[1], W = w / r[2], k1 = Math.sqrt(U * U + V * V + W * W); return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1; };
  const at = (x, y, z) => { let d = 1e9; for (const q of P) { const e = one(q, x, y, z), s = q.s, w = Math.max(0, s - Math.abs(d - e)) / s; d = Math.min(d, e) - w * w * s * .25; } return d; };
  const [X, Y, Z] = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / h) + 1), F = new Float32Array(X * Y * Z), id = (i, j, l) => (l * Y + j) * X + i; 
  // blocks of four that are well inside or well outside need only one look
  const far = h * 1.5 * 1.74 * 1.2 + Math.max(...P.map(q => q.s)) * .3; for (let L = 0; L < Z; L += 4) for (let J = 0; J < Y; J += 4) for (let I = 0; I < X; I += 4) { const d = at(lo[0] + (I + 1.5) * h, lo[1] + (J + 1.5) * h, lo[2] + (L + 1.5) * h), all = Math.abs(d) > far; for (let l = L; l < Math.min(Z, L + 4); l++) for (let j = J; j < Math.min(Y, J + 4); j++) for (let i = I; i < Math.min(X, I + 4); i++) F[id(i, j, l)] = all ? d : at(lo[0] + i * h, lo[1] + j * h, lo[2] + l * h); }

  const cell = new Int32Array(X * Y * Z).fill(-1), V = [], quads = []; const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let l = 0; l < Z - 1; l++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) { const f = []; let m = 0; for (let c = 0; c < 8; c++) { f[c] = F[id(i + (c & 1), j + (c >> 1 & 1), l + (c >> 2))]; if (f[c] < 0) m++; } if (!m || m === 8) continue; let n = 0, x = 0, y = 0, z = 0; for (const [a, b] of E) if (f[a] < 0 !== f[b] < 0) { const t = f[a] / (f[a] - f[b]); x += lerp(a & 1, b & 1, t); y += lerp(a >> 1 & 1, b >> 1 & 1, t); z += lerp(a >> 2, b >> 2, t); n++; } cell[id(i, j, l)] = V.length; V.push([lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (l + z / n) * h]); }
  for (let l = 1; l < Z - 1; l++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) { const a = F[id(i, j, l)] < 0; if (a !== F[id(i + 1, j, l)] < 0) quads.push([a, id(i, j - 1, l - 1), id(i, j, l - 1), id(i, j, l), id(i, j - 1, l)]); if (a !== F[id(i, j + 1, l)] < 0) quads.push([a, id(i - 1, j, l - 1), id(i - 1, j, l), id(i, j, l), id(i, j, l - 1)]); if (a !== F[id(i, j, l + 1)] < 0) quads.push([a, id(i - 1, j - 1, l), id(i, j - 1, l), id(i, j, l), id(i - 1, j, l)]); }
  // where each point is on its nearest lump: that is what the fur follows
  const look = ([x, y, z]) => { const e = h * .3, g = at(x + e, y - e, z - e), a = at(x - e, y - e, z + e), b = at(x - e, y + e, z - e), c = at(x + e, y + e, z + e); v.set(g - a - b + c, -g - a + b + c, -g + a - b + c).normalize(); let best = 0, bd = 1e9, w = 0; const C = new THREE.Color(0, 0, 0); P.forEach((q, i) => { const d = one(q, x, y, z), s = Math.exp(-Math.max(0, d) / (q.s * .42 + .004)); C.r += q.c.r * s; C.g += q.c.g * s; C.b += q.c.b * s; w += s; if (d < bd) { bd = d; best = i; } }); C.multiplyScalar(1 / w); return { n: v.toArray(), c: shade(C, x, y, z, v), best }; }, info = V.map(look);
  const pos = [], nor = [], col = [], st = [], idx = [], seen = new Map(); const uv = (i, w) => { const q = P[w], I = q.I, [x, y, z] = V[i]; return [Math.atan2(I[0] * x + I[4] * y + I[8] * z + I[12], -(I[1] * x + I[5] * y + I[9] * z + I[13])) / TAU, I[2] * x + I[6] * y + I[10] * z + I[14]]; };
  for (const [a, ...q] of quads) { const c = q.map(i => cell[i]); if (c.some(i => i < 0)) continue; const w = info[c[0]].best, turns = Math.max(1, Math.round((P[w].r[0] + P[w].r[1]) * 3)), first = uv(c[0], w)[0], ids = c.map(i => { let [s, t] = uv(i, w); const o = Math.round(s - first); s = (s - o) * turns; const key = i + '/' + w + '/' + o; if (!seen.has(key)) { seen.set(key, pos.length / 3); pos.push(...V[i]); nor.push(...info[i].n); col.push(info[i].c.r, info[i].c.g, info[i].c.b); st.push(s, t); } return seen.get(key); }); idx.push(...(a ? [ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]] : [ids[0], ids[2], ids[1], ids[0], ids[3], ids[2]])); }
  const g = new THREE.BufferGeometry(); for (const [n, d, s] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['st', st, 2]]) g.setAttribute(n, new THREE.Float32BufferAttribute(d, s)); g.setIndex(idx);
  // on(): the nearest place on the skin, or off it by so much. look(): which way it faces there, and its colour
  g.userData = { look, on: (p, off = 0) => { let q = [...p]; for (let i = 0; i < 6; i++) { const d = at(...q) - off, { n } = look(q); q = q.map((a, j) => a - n[j] * d * .9); } return q; } }; return g;
}
// fuzz(): short soft hairs that stand off a melted shape, so its edge is furry and not cut out. They take the colour and the light of the skin under them
function fuzz(g, n, { len = .09, r = .016, lean = [0, -.35, -1], up = .55, where = () => true, seed = 3, color, leaf } = {}) {
  let q = seed * 7919 + 1; const R = () => (q = (q * 16807) % 2147483647) / 2147483647, P = g.attributes.position, pos = [], nor = [], col = [], st = [], a = new THREE.Vector3(), b = new THREE.Vector3(), N = new THREE.Vector3(), I = g.index.array, F = I.length / 3, fine = Q > .6 ? 2.2 : 1, size = []; let sum = 0;
  for (let i = 0; i < F; i++) { N.fromBufferAttribute(P, I[i * 3]); a.fromBufferAttribute(P, I[i * 3 + 1]).sub(N); b.fromBufferAttribute(P, I[i * 3 + 2]).sub(N); size.push(sum += a.cross(b).length()); }
  const between = (t, u, v) => { const n = [0, 0, 0], c = [0, 0, 0], A = g.attributes.normal.array, B = g.attributes.color.array; [1 - u - v, u, v].forEach((w, j) => { const o = I[t * 3 + j] * 3; for (let k = 0; k < 3; k++) { n[k] += A[o + k] * w; c[k] += B[o + k] * w; } }); const l = Math.hypot(...n) || 1; return { n: n.map(q => q / l), c: new THREE.Color(...c) }; };
  const plain = t => { const j = I[t * 3], n = g.attributes.normal, c = g.attributes.color; return { n: [n.getX(j), n.getY(j), n.getZ(j)], c: new THREE.Color().fromBufferAttribute(c, j) }; };
  for (let i = 0; i < n * fine; i++) { const w = R() * sum; let lo = 0, hi = F - 1; while (lo < hi) { const m = lo + hi >> 1; if (size[m] < w) lo = m + 1; else hi = m; } const u = R(), v = R() * (1 - u), at = [0, 1, 2].map(k => { const c = [0, 1, 2].map(j => P.array[I[lo * 3 + j] * 3 + k]); return c[0] + (c[1] - c[0]) * u + (c[2] - c[0]) * v; }), l = !g.userData.look ? plain(lo) : fine > 1 ? g.userData.look(at) : between(lo, u, v); if (!where(...at, l.n, I[lo * 3])) continue;
    N.set(...l.n); b.set(lean[0] + (R() - .5) * .5, lean[1] + (R() - .5) * .5, lean[2] + (R() - .5) * .5); b.addScaledVector(N, -b.dot(N)).normalize().addScaledVector(N, up).normalize(); a.crossVectors(b, N).normalize().multiplyScalar(r / Math.sqrt(fine)); const L = len * (.65 + R() * .6), C = color ? l.c.set(color) : l.c, k = .92 + R() * .2;
    for (const [s, h] of leaf ? [[0, -.1], [1, .4], [0, 1], [0, -.1], [0, 1], [-1, .4]] : [[-1, -.15], [1, -.15], [.15, 1]]) { pos.push(at[0] + a.x * s + b.x * L * h, at[1] + a.y * s + b.y * L * h, at[2] + a.z * s + b.z * L * h); nor.push(...l.n); col.push(C.r * k, C.g * k, C.b * k); st.push(R() * .02 + s * .01, h * L); } }
  const o = new THREE.BufferGeometry(); for (const [k, d, s] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['st', st, 2]]) o.setAttribute(k, new THREE.Float32BufferAttribute(d, s)); return o;
}
// coat(): real coats are darker underneath and never one flat colour
const coat = (c, x, y, z, n) => c.multiplyScalar((1 - .3 * Math.max(0, -n.y)) * (1 + .07 * Math.sin(x * 7.3 + z * 3.1) * Math.sin(y * 6.1 + z * 5.7) + .05 * Math.sin(x * 17 + y * 13) * Math.sin(z * 19 - y * 7)));
// put(): rows of [shape, colour or f(x, y, z, u, v) (null: the shape has its own), kind, [x, y, z], [turns], scale] into one mesh
function put(rows, mat = MAT) {
  let N = 0, I = 0; const parts = rows.map(r => { const g = smooth(r[0]); N += g.attributes.position.count; I += g.index ? g.index.count : g.attributes.position.count; return g; });
  const pos = new Float32Array(N * 3), nor = new Float32Array(N * 3), col = new Float32Array(N * 3), st = new Float32Array(N * 2), kd = new Float32Array(N), idx = new Uint32Array(I), v = new THREE.Vector3(), M = new THREE.Matrix4(), NM = new THREE.Matrix3(), C = new THREE.Color(), seen = {}; let o = 0, e = 0;
  rows.forEach(([, color, kind = 'plain', p = [0, 0, 0], r = [0, 0, 0], s = 1], w) => { const g = parts[w], q = g.attributes, [su, sv] = g.userData.size || [1, 1], S = Array.isArray(s) ? s : [s, s, s], k = ID[kind] ?? 0, n = q.position.count; M.compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...S)); NM.getNormalMatrix(M);
    for (let i = 0; i < n; i++) { const j = o + i, x = q.position.getX(i), y = q.position.getY(i), z = q.position.getZ(i), a = q.st.getX(i), b = q.st.getY(i), c = color === null ? C.fromBufferAttribute(q.color, i) : typeof color === 'function' ? color(x, y, z, a, b) : color; if (typeof c === 'string') C.copy(seen[c] ||= new THREE.Color(c)); else if (c !== C) C.copy(c);
      col[j * 3] = C.r; col[j * 3 + 1] = C.g; col[j * 3 + 2] = C.b; v.set(x, y, z).applyMatrix4(M); pos[j * 3] = v.x; pos[j * 3 + 1] = v.y; pos[j * 3 + 2] = v.z; v.set(q.normal.getX(i), q.normal.getY(i), q.normal.getZ(i)).applyMatrix3(NM).normalize(); nor[j * 3] = v.x; nor[j * 3 + 1] = v.y; nor[j * 3 + 2] = v.z; st[j * 2] = a * su; st[j * 2 + 1] = b * sv; kd[j] = k; }
    const flip = S[0] * S[1] * S[2] < 0, T = g.index?.array, m = T ? T.length : n; for (let i = 0; i < m; i += 3) { const a = T ? T[i] : i, b = T ? T[i + 1] : i + 1, c = T ? T[i + 2] : i + 2; idx[e++] = o + a; idx[e++] = o + (flip ? c : b); idx[e++] = o + (flip ? b : c); } o += n; });
  const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['st', st, 2], ['kind', kd, 1]]) g.setAttribute(n, new THREE.BufferAttribute(a, k)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return new THREE.Mesh(g, mat);
}
// place(): moves, turns and sizes a whole list of rows
const place = (rows, at, k = 1, rot = [0, 0, 0]) => rows.map(([g, c, kind, p = [0, 0, 0], r = [0, 0, 0], s = 1]) => { const o = new THREE.Object3D(), t = new THREE.Object3D(), e = new THREE.Vector3(), q = new THREE.Quaternion(), z = new THREE.Vector3(); o.position.set(...p); o.rotation.set(...r); o.scale.set(...(Array.isArray(s) ? s : [s, s, s])); t.position.set(...at); t.rotation.set(...rot); t.scale.setScalar(k); t.add(o); t.updateMatrixWorld(true); o.matrixWorld.decompose(e, q, z); const E = new THREE.Euler().setFromQuaternion(q); return [g, c, kind, e.toArray(), [E.x, E.y, E.z], z.toArray()]; });
// keep(name, make): the first figure of a kind is worked out, and the next ones of the same kind use its shapes again. make() must do the same thing each time
const TAPES = new Map(); let tape = null;
const keep = (name, make) => { if (tape) return make(); const key = name + '/' + Q, old = TAPES.get(key), t = tape = { old: !!old, list: old || [], i: 0 }; try { const o = make(); if (!old) TAPES.set(key, t.list); return o; } finally { tape = null; } };
const put1 = (rows, mat) => { const g = put(rows, mat).geometry; g.dispose = () => {}; return g; }; // others may still be using these shapes, so they are never thrown away // only the finished shapes are kept, not the parts they were made from
const empty = g => { const o = new THREE.BufferGeometry(); for (const [n, k] of [['position', 3], ['normal', 3], ['color', 3], ['st', 2]]) o.setAttribute(n, new THREE.Float32BufferAttribute([], k)); o.userData = g.userData; return o; };
const taped = f => (...a) => { const t = tape; if (!t) return f(...a); if (t.old) return t.list[t.i++]; tape = null; const g = f(...a); tape = t; t.list.push(f === put1 || !g.isBufferGeometry ? g : empty(g)); return g; };
const putGeo = taped(put1), putKept = (rows, mat = MAT) => tape ? new THREE.Mesh(putGeo(rows, mat), mat) : put(rows, mat);
return { KINDS, MAT, SMALL, makeMaterial, ground, TAU, clamp, sm, lerp, hue, mixc, two, setFine, fine: () => Q, keep, grid: taped(grid), spline, lock: taped(lock), ball: taped(ball), gown: taped(gown), smooth: taped(smooth), melt: taped(melt), fuzz: taped(fuzz), coat, put: putKept, place: taped(place), seam };
})();
