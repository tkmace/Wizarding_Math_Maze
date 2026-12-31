// The four creatures of Wizard Math Maze, in the lifelike look but a shade darker than the arcade's animals. Needs ../engine/lifelike.js.
//
// BEAST.list            { id, name, glow, tall, sky }: tall is the height next to a wizard of 3.25, sky is how far it hovers above the floor
// BEAST.make(id)        a group that stands on y = 0 and looks along +z
// BEAST.pose(g, o)      o: { t seconds, dt, charge 0..1 (its own spell growing), hit 0..1 (just struck), gone 0..1 (running off), look [x, y] }
const BEAST = (() => {
const { put, lock, ball, grid, melt, fuzz, two, sm, hue, TAU, clamp, smooth } = LIFE;
const list = [
  { id: 'imp', name: 'Cinder Imp', glow: '#ff8a2e', tall: 2.35, sky: 0 },
  { id: 'slime', name: 'Rune Slime', glow: '#6dffc0', tall: 1.75, sky: 0 },
  { id: 'batling', name: 'Night Batling', glow: '#c79bff', tall: 2.0, sky: .75 },
  { id: 'golem', name: 'Chalk Golem', glow: '#8fd8ff', tall: 2.95, sky: 0 }];
const at = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); return o; }, group = (...o) => { const g = new THREE.Group(); g.add(...o); return g; };
const hx = c => '#' + c.getHexString(), dark = (c, k) => hx(new THREE.Color(c).multiplyScalar(k));

// An eye that shines in the dark: a deep ball, a bright ring and a slit. The lids are a second mesh, for blinking and for a scowl.
function eye(r, glow, skin, { slit = .3, kind = 'leather', scowl = .35, side = 0 } = {}) {
  const c0 = new THREE.Color('#fff6d8'), c1 = new THREE.Color(glow), c2 = new THREE.Color(glow).multiplyScalar(.35), k = new THREE.Color('#08040c');
  const e = put([[ball(r, r, r, 40), (x, y, z) => { const a = Math.hypot(x, y) / r; if (z < 0 || a > .93) return k; if (Math.hypot(x / slit, y) / r < .56) return k; return a < .5 ? c0.clone().lerp(c1, sm(.1, .5, a)) : c1.clone().lerp(c2, sm(.5, .93, a)); }, 'glow'],
    [ball(r * .17, r * .17, r * .08, 10), '#ffffff', 'glow', [-r * .34, r * .4, r * .84]]]);
  const cap = (from, to) => grid((u, v) => { const a = (u - .5) * Math.PI * 1.12, b = from + (to - from) * v, q = r * 1.09; return [Math.sin(a) * Math.cos(b) * q, Math.sin(b) * q, Math.cos(a) * Math.cos(b) * q]; }, 26, 10, { closed: false });
  const lid = put([[cap(1.5, .0), skin, kind]]), low = put([[cap(-1.5, -.62), skin, kind]]); lid.rotation.set(-.62, 0, side * scowl);
  return Object.assign(group(e, lid, low), { userData: { lid, low, e, side, scowl, r, glow, skin } });
}
// Skin of a wing: stretched between the arm and long fingers, with a scalloped lower edge
function wing(s, { span, drop, skin, bone, edge, n = 4, kind = 'leather' }) {
  const wrist = [span * .42, span * .36, -.02], tips = Array.from({ length: n }, (_, i) => { const a = 1.0 - i / (n - 1) * 1.75; return [wrist[0] + Math.cos(a) * span * (.66 - .1 * (i / (n - 1))), wrist[1] + Math.sin(a) * span * .62 - i * drop * .08, -.05 - i * .03]; }), root = [0, -drop, 0], S = p => [p[0] * s, p[1], p[2]];
  const rows = [[lock([[0, 0, 0], [span * .2, span * .26, .02], wrist].map(S), [.075, .055, .05], { n: 9, m: 8 }), bone, kind], [lock([wrist, [wrist[0] - .02, wrist[1] + .13, .05], [wrist[0] + .05, wrist[1] + .22, .1]].map(S), [.035, .026, .002], { n: 7, m: 6 }), edge, 'leather']];
  const ends = [...tips, root];
  tips.forEach((t, i) => rows.push([lock([wrist, [(wrist[0] + t[0]) / 2 + .03, (wrist[1] + t[1]) / 2 + .06, -.01], t].map(S), [.038, .026, .006], { n: 7, m: 9 }), bone, kind]));
  for (let i = 0; i < n; i++) { const a = ends[i], b = ends[i + 1]; rows.push([grid((u, v) => { const dip = Math.sin(v * Math.PI) * .2 * u * u, x = a[0] + (b[0] - a[0]) * v, y = a[1] + (b[1] - a[1]) * v, z = a[2] + (b[2] - a[2]) * v, q = i === n - 1 ? [wrist[0] * (1 - v), wrist[1] * (1 - v), -.02] : wrist; const w = u * (1 - dip * 1.5); return [(q[0] + (x - q[0]) * w) * s, q[1] + (y - q[1]) * w + dip * .2, q[2] + (z - q[2]) * w - Math.sin(v * Math.PI) * .09 * u]; }, 14, 12, { closed: false, size: [2, 2] }), (x, y, z, u, v) => hue(skin, edge, .75 * sm(.72, 1, u) * .6 + .16 * Math.sin(v * 9 + u * 5) ** 2), kind]); }
  return put(rows);
}
const claws = (x, y, z, c, k = 1, n = 3) => Array.from({ length: n }, (_, i) => [lock([[0, 0, 0], [0, .015 * k, .06 * k], [0, -.04 * k, .12 * k]], [.026 * k, .02 * k, .001], { n: 7, m: 6 }), c, 'metal', [x + (i - (n - 1) / 2) * .062 * k, y, z], [0, (i - (n - 1) / 2) * .28, 0]]);

const make = {
  // ---------- Cinder Imp: burnt black skin that has cracked, with the fire showing through ----------
  imp() {
    const c = '#3a2227', d = '#1d1118', w = '#6b3026', fire = '#ff8a2e', hot = '#ffd76a', horn = '#2a2026';
    const paint = (q, x, y, z, n) => q.lerp(new THREE.Color(w), .75 * sm(.05, .34, z) * sm(1.05, .55, y) * sm(.2, .5, y)).lerp(new THREE.Color(d), .55 * sm(.2, -.35, z)).multiplyScalar(.8 + .25 * Math.sin(x * 13) * Math.sin(y * 11 + 1) + .2 * n.y);
    const seams = (g, L, r = .013) => L.map((p, i) => [lock(p.map(q => g.userData.on(q, .001)), [r * .3, r, r * 1.15, r * .8, r * .2], { n: 6, m: 14 }), i % 2 ? fire : hot, 'glow']);
    const b = melt([[[.36, .42, .3], c, [0, .92, 0]], [[.31, .27, .27], c, [0, .7, .06]], [[.25, .2, .2], c, [0, 1.2, .02]], ...two(s => [[[.17, .22, .18], c, [s * .22, .52, .05], [-.35, 0, s * .1]], [[.1, .2, .1], c, [s * .27, .27, -.05], [.45, 0, 0]], [[.115, .065, .18], c, [s * .28, .07, .07]]])], { h: .055, k: .12, shade: paint });
    const body = put([[b, null, 'leather'], ...seams(b, [[[-.05, 1.12, .4], [.04, 1.0, .4], [-.03, .88, .4], [.06, .76, .4], [0, .62, .4]], [[.04, 1.0, .4], [.14, .97, .4], [.22, 1.03, .3], [.3, 1.0, .2]], [[-.03, .88, .4], [-.13, .84, .4], [-.2, .89, .4], [-.3, .84, .2]], [[.06, .76, .4], [.16, .74, .4], [.22, .66, .3]], [[-.13, .84, .4], [-.17, .74, .4], [-.14, .66, .4]], [[.2, .5, .4], [.24, .42, .3], [.22, .33, .2]], [[-.2, .56, .4], [-.27, .46, .3], [-.24, .36, .2]], [[0, 1.2, -.4], [.05, 1, -.4], [-.04, .82, -.4], [.03, .6, -.4]], [[.05, 1, -.4], [.18, .94, -.4], [.28, .98, -.2]]]), ...two(s => claws(s * .28, .06, .22, d, 1.1))]);
    const h = melt([[[.36, .3, .3], c, [0, .26, 0]], [[.25, .16, .2], c, [0, .12, .15]], [[.3, .07, .1], c, [0, .4, .2], [.25, 0, 0]], [[.07, .055, .08], c, [0, .24, .34]], ...two(s => [[[.09, .075, .09], c, [s * .24, .14, .17]], [[.06, .2, .035], c, [s * .42, .34, -.04], [0, 0, -s * .95]]])], { h: .045, k: .085, shade: (q, x, y, z, n) => q.lerp(new THREE.Color(w), .6 * sm(.12, .34, z) * sm(.3, .1, y)).lerp(new THREE.Color(d), .5 * sm(.38, .5, y)).multiplyScalar(.85 + .3 * n.y + .15 * Math.sin(x * 15 + 1) * Math.sin(y * 17)) });
    const teeth = [-.15, -.09, -.03, .03, .09, .15].map((x, i) => [lock([[0, 0, 0], [0, -.035, .008], [0, i % 5 ? -.055 : -.085, 0]], [.02, .016, .001], { n: 6, m: 5 }), '#f2e3c0', 'eye', [x, .105 - Math.abs(x) * -.28, .335 - Math.abs(x) * .32]]);
    const head = put([[h, null, 'leather'], ...seams(h, [[[-.02, .56, .1], [.05, .5, .3], [-.02, .45, .4]], [[.05, .5, .3], [.14, .5, .3], [.2, .44, .3]], [[.24, .08, .3], [.3, .16, .2], [.33, .27, .1]], [[-.26, .1, .3], [-.31, .2, .2]], [[0, .5, -.4], [.08, .35, -.4], [-.02, .2, -.4]]], .011),
      [grid((u, v) => { const a = (u - .5) * 1.7, k = Math.cos((u - .5) * Math.PI); return [Math.sin(a) * .27, .115 + Math.abs(a) ** 2 * .1 - v * .1 * k, Math.cos(a) * .27 + .087 - v * .01]; }, 24, 6, { closed: false }), (x, y, z, u, v) => hue(fire, '#5a0f08', v), 'glow'], ...teeth,
      ...two(s => [[lock([[s * .2, .48, .04], [s * .33, .68, -.02], [s * .38, .9, .08], [s * .3, 1.06, .22]], [.088, .074, .05, .003], { ridge: .1, k: 7, n: 14, m: 24 }), (x, y) => hue(horn, fire, sm(.88, 1.08, y) * .95), 'leather'], ...[.2, .4, .6].map(t => [lock(Array.from({ length: 7 }, (_, i) => { const a = i / 6 * TAU, p = [[.2, .48, .04], [.33, .68, -.02], [.38, .9, .08]], q = t < .3 ? [.26, .57, .01] : t < .5 ? [.325, .67, -.015] : [.365, .79, .02], r = .088 - t * .035; return [s * (q[0] + Math.cos(a) * r), q[1] + Math.sin(a) * r * .3, q[2] + Math.sin(a) * r]; }), [.011, .011], { n: 5, m: 14 }), dark(horn, .6), 'leather'])]),
      ...two(s => [[lock([[s * .06, .245, .4], [s * .065, .25, .405]], [.014, .014], { n: 6, m: 3 }), '#120608', 'plain']])]);
    const eyes = two(s => [at(eye(.092, '#ffb43a', c, { slit: .26, scowl: .5, side: s }), s * .135, .305, .235, 0, s * .22, 0)]); head.add(...eyes); at(head, 0, 1.22, .06);
    const arms = two(s => { const a = put([[melt([[[.095, .2, .095], c, [s * .04, -.15, 0], [0, 0, s * .2]], [[.08, .2, .08], c, [s * .1, -.42, .08], [-.5, 0, 0]], [[.1, .09, .1], c, [s * .11, -.6, .19]]], { h: .045, k: .07, shade: (q, x, y, z, n) => q.multiplyScalar(.8 + .3 * n.y) }), null, 'leather'], ...claws(s * .11, -.63, .25, hot, 1.35, 4), [lock([[s * .1, -.05, .095], [s * .12, -.2, .1], [s * .08, -.32, .115]], [.004, .012, .003], { n: 6, m: 10 }), fire, 'glow']]); return [at(a, s * .33, 1.24, .02)]; });
    const wings = two(s => [at(wing(s, { span: .95, drop: .42, skin: '#4a1d1c', bone: '#241519', edge: '#ff7a24' }), s * .15, 1.2, -.24, 0, s * .45, 0)]);
    const flame = put([[lock([[0, 0, 0], [.03, .12, 0], [-.02, .25, 0], [.02, .4, 0]], [.05, .1, .06, .002], { ridge: .3, k: 4 }), (x, y) => hue('#fff0a8', '#ff5a18', sm(.05, .32, y)), 'glow']]), tail = group(put([[lock([[0, .62, -.24], [.05, .4, -.55], [.3, .35, -.8], [.5, .6, -.85], [.52, .82, -.78]], [.085, .06, .045, .034, .03], { n: 10, m: 30 }), (x, y) => hue(c, fire, sm(.68, .82, y) * sm(.4, .5, x)), 'leather']]), at(flame, .52, .8, -.78));
    return { body: group(body, tail), head, arms, wings, eyes, tail, flame, sparks: ['#ffb23e', '#ff6a1e'] };
  },
  // ---------- Rune Slime: you can see right into it, and it has swallowed things ----------
  slime() {
    const c = '#1f7a5c', lip = '#0a2a26', rune = '#a8ffd8', bone = '#d9d2b4', skin = '#2a8a68';
    const lumps = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU + .3, r = .62 + .1 * Math.sin(i * 2.4); return [[.24 + .05 * Math.sin(i * 1.7), .13, .24], c, [Math.sin(a) * r, .1, Math.cos(a) * r * .9]]; });
    const g = melt([[[.66, .58, .6], c, [0, .64, 0]], [[.5, .4, .46], c, [.02, 1.08, -.02]], [[.15, .15, .14], c, [-.1, 1.5, -.04]], [[.09, .09, .09], c, [-.2, 1.64, -.04]], [[.74, .16, .68], c, [0, .14, 0]], ...lumps], { h: .075, k: .2, shade: (q, x, y, z, n) => q.lerp(new THREE.Color('#7dffc4'), .5 * sm(.8, 1.7, y) + .22 * n.y + .1).lerp(new THREE.Color('#0d4a42'), .5 * sm(.5, 0, y)) });
    const glass = LIFE.makeMaterial({ transparent: true, opacity: .5, side: THREE.FrontSide, depthWrite: false }), shell = put([[g, null, 'wet']], glass); shell.renderOrder = 3;
    const back = put([[g, (x, y) => hue('#0a2d28', '#1f7d60', sm(0, 1.4, y)), 'plain']], new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.BackSide })); back.renderOrder = 1;
    const digit = (pts, r = .02) => lock(pts, [r, r * 1.1, r], { n: 6, m: pts.length * 4 }), S = .15;
    const runes = [[[0, 1], [.75, 0], [0, -1], [-.75, 0], [0, 1], [0, -1]], [[-.8, 1], [-.8, -1], [-.8, .2], [.7, 1], [.1, .55], [.8, -.9]], [[-.8, -1], [0, 1], [.8, -1], [.45, -.1], [-.45, -.1]], [[-.7, .9], [.7, -.9], [0, 0], [.7, .9], [-.7, -.9]]].map((p, i) => { const m = put([[digit(p.map(([x, y]) => [x * S * .62, y * S, 0])), rune, 'glow']]); m.userData.a = i; return m; });
    const skull = [[ball(.13, .12, .13, 26), bone, 'plain'], [ball(.075, .06, .07, 16), bone, 'plain', [0, -.1, .06]], ...two(s => [[ball(.036, .042, .03, 12), '#0c1512', 'plain', [s * .05, .0, .108]]]), [ball(.014, .02, .02, 8), '#0c1512', 'plain', [0, -.055, .12]]];
    const inside = group(at(put(skull), -.22, .34, .24, .3, .5, .5), at(put([[lock([[-.17, 0, 0], [0, .012, 0], [.17, 0, 0]], [.026, .02, .026], { n: 8, m: 6 }), bone, 'plain'], ...two(s => [[ball(.036, .036, .036, 10), bone, 'plain', [s * .18, .022, 0]], [ball(.036, .036, .036, 10), bone, 'plain', [s * .18, -.022, 0]]])]), .28, .3, .25, 0, .4, .7), at(put([[new THREE.TorusGeometry(.055, .018, 8, 18), '#e2a93a', 'metal', [0, .1, 0]], [new THREE.CylinderGeometry(.017, .017, .2, 8), '#e2a93a', 'metal', [0, -.05, 0]], [new THREE.BoxGeometry(.07, .022, .02), '#e2a93a', 'metal', [.035, -.13, 0]], [new THREE.BoxGeometry(.05, .022, .02), '#e2a93a', 'metal', [.028, -.09, 0]]]), .1, .6, .3, .2, 0, -.7), ...runes);
    inside.traverse(o => { o.renderOrder = 2; });
    const eyes = two(s => [at(eye(.13, '#d8ff7a', skin, { slit: .3, kind: 'wet', scowl: .28, side: s }), s * .215, 1.1, .375, 0, s * .32, 0)]); eyes.forEach(e => e.traverse(o => { o.renderOrder = 4; }));
    const mouth = put([[grid((u, v) => { const a = (u - .5) * 1.5, k = Math.cos((u - .5) * Math.PI); return [Math.sin(a) * .42, .86 + Math.abs(a) ** 2 * .08 - v * .1 * k, Math.cos(a) * .5 + .075]; }, 24, 6, { closed: false }), (x, y, z, u, v) => hue('#041410', '#0f4a3a', v), 'wet'], ...[-.12, .1].map(x => [lock([[0, 0, 0], [0, .035, .01], [0, .07, 0]], [.03, .02, .001], { n: 6, m: 5 }), '#e9f7d0', 'eye', [x, .79, .565]])]); mouth.renderOrder = 4;
    return { body: group(back, inside, shell), head: group(mouth, ...eyes), arms: [], wings: [], eyes, runes, shell, sparks: ['#7dffc4', '#d8ff7a'], soft: true };
  },
  // ---------- Night Batling: black fur with the moon on it, and three eyes ----------
  batling() {
    const c = '#2c2440', d = '#15101f', m = '#6a5a94', glow = '#c79bff', inner = '#7a3f6a';
    const shade = (q, x, y, z, n) => q.lerp(new THREE.Color(m), .5 * sm(.15, .4, z) * sm(.95, .6, y) * sm(.2, .45, y)).lerp(new THREE.Color(d), .5 * sm(.1, -.3, z)).multiplyScalar(.9 + .35 * n.y);
    const b = melt([[[.34, .38, .3], c, [0, .5, 0]], [[.29, .24, .26], c, [0, .78, .02]], ...two(s => [[[.085, .1, .1], c, [s * .15, .17, .06]]])], { h: .055, k: .12, shade });
    const h = melt([[[.35, .31, .3], c, [0, .2, .03]], [[.17, .12, .14], c, [0, .1, .25]], ...two(s => [[[.13, .11, .11], c, [s * .19, .13, .17]]])], { h: .045, k: .085, shade: (q, x, y, z, n) => q.lerp(new THREE.Color(m), .4 * sm(.2, .36, z) * sm(.22, .06, y)).multiplyScalar(.92 + .35 * n.y) });
    const body = put([[b, null, 'fur'], [fuzz(b, 2600, { len: .1, r: .013, lean: [0, -1, .1], up: .3 }), null, 'fur'], ...two(s => claws(s * .15, .1, .12, '#c9bfae', 1.15))]);
    const ear = s => [[grid((u, v) => { const a = (u - .5) * 2, k = Math.sin(Math.min(1, v * 1.02) ** .62 * Math.PI) * .235 + .01; return [s * (.2 + v * .3 + a * k * .8), .36 + v * .62 - Math.abs(a) * .07, -.03 + (a * a) * .11 - v * .06]; }, 18, 18, { closed: false }), (x, y, z, u, v) => hue(inner, c, sm(.24, .5, Math.abs(u - .5)) + .25 * v), 'velvet'], ...[-.42, 0, .42].map(a => [lock([[s * .2, .37, .0], [s * (.33 + a * .1), .62, -.02], [s * (.45 + a * .1), .82, -.05]], [.012, .009, .002], { n: 5, m: 8 }), dark(inner, .7), 'leather'])];
    const head = put([[h, null, 'fur'], [fuzz(h, 1900, { len: .075, r: .011, lean: [0, -.6, -.6], up: .35, where: (x, y, z) => !(z > .22 && y > .02 && y < .4) }), null, 'fur'], ...two(ear),
      [ball(.06, .042, .04, 14), '#3d1f3c', 'wet', [0, .165, .39]], ...two(s => [[lock([[s * .05, .19, .385], [s * .075, .245, .36], [s * .03, .27, .36]], [.022, .018, .002], { n: 6, m: 6 }), '#55304f', 'wet'], [lock([[0, 0, 0], [0, -.04, .012], [0, -.085, 0]], [.02, .014, .001], { n: 6, m: 5 }), '#f6eeda', 'eye', [s * .065, .055, .35]]]),
      [grid((u, v) => { const a = (u - .5) * 1.6, k = Math.cos((u - .5) * Math.PI); return [Math.sin(a) * .15, .055 + Math.abs(a) ** 2 * .05 - v * .05 * k, .365 - Math.abs(a) * .1]; }, 16, 4, { closed: false }), '#1b0612', 'wet']]);
    const eyes = [...two(s => [at(eye(.096, glow, c, { slit: .4, kind: 'velvet', scowl: .3, side: s }), s * .175, .25, .235, 0, s * .32, 0)]), at(eye(.066, '#ff9ae0', c, { slit: .4, kind: 'velvet', scowl: 0 }), 0, .4, .265, -.35, 0, 0)]; head.add(...eyes); at(head, 0, .82, .08);
    const wings = two(s => [at(wing(s, { span: 1.35, drop: .5, skin: '#3a2550', bone: '#1d1528', edge: '#8a5ac0', n: 5 }), s * .22, .78, -.08, 0, s * .1, 0)]);
    return { body, head, arms: [], wings, eyes, sparks: ['#d9b8ff', '#8f6bff'], fly: true };
  },
  // ---------- Chalk Golem: an old blackboard wall that got up, still covered in chalk doodles ----------
  golem() {
    const c = '#667083', d = '#2c3341', chalk = '#eef0ea', glow = '#8fd8ff', moss = '#4f6b3a';
    let q = 41; const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
    // A block of slate: a box with its corners knocked off and its sides not quite flat
    const slab = (w, h, z, cut = .16) => { const n = 7, g = new THREE.BoxGeometry(w, h, z, n, n, n).toNonIndexed(), p = g.attributes.position, seed = R() * 9, mn = Math.min(w, h, z) * cut * 1.9, lean = [R() - .5, R() - .5, R() - .5]; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), v = p.getZ(i); const ax = w / 2 - Math.abs(x), ay = h / 2 - Math.abs(y), az = z / 2 - Math.abs(v), near = [ax, ay, az].sort((a, b) => a - b), e = Math.max(0, mn - near[1]) * .62, jag = .5 + .5 * Math.sin(x * 9 + seed) * Math.sin(y * 8 + seed * 2) * Math.sin(v * 10 + 1); const k = 1 - e * (1.1 + jag) / Math.max(w, h, z); x *= 1 + lean[0] * .22 * y / h; y *= 1 + lean[1] * .24 * x / w; v *= 1 + lean[2] * .2 * y / h; p.setXYZ(i, x * k + Math.sin(y * 5 + seed) * .012, y * k + Math.sin(x * 6 + seed) * .012, v * k + Math.sin(x * 4 + y * 5 + seed) * .012); } g.deleteAttribute('normal'); g.deleteAttribute('uv'); return g; };
    const paint = (top, half) => (x, y, z) => { const o = hue(c, d, .4 + .4 * Math.sin(x * 7 + z * 5) * Math.sin(y * 6 + 2) + .35 * sm(half, -half, y)); return top ? o.lerp(new THREE.Color(moss), .85 * sm(half * .55, half * .95, y + .05 * Math.sin(x * 19) + .05 * Math.sin(z * 23))) : o; };
    const line = (p, r = .016) => [lock(p, [r * .6, r, r * .8, r, r * .5], { n: 5, m: p.length * 5 }), chalk, 'plain'];
    // chalk doodles, and never a number: a child took the sum that was here for the question to answer
    const at2 = (pts, X, Y, k, z) => line(pts.map(([a, b]) => [X + a * k, Y + b * k, z]), k * .1), ring = (n, r, from = 0, to = TAU) => Array.from({ length: n }, (_, i) => { const a = from + (to - from) * i / (n - 1), q = typeof r === 'function' ? r(i / (n - 1)) : r; return [Math.sin(a) * q, Math.cos(a) * q]; });
    const star = Array.from({ length: 6 }, (_, i) => { const a = i * 4 * Math.PI / 5; return [Math.sin(a), Math.cos(a)]; }), spiral = ring(26, u => .12 + u * .88, 0, TAU * 2.2);
    const doodles = (z = .338) => [at2(spiral, -.24, 1.44, .2, z), ...star.slice(1).map((b, i) => at2([star[i], [(star[i][0] + b[0]) / 2, (star[i][1] + b[1]) / 2], b], .2, 1.5, .16, z)), at2(ring(14, 1, .5, 3.6), .16, 1.16, .11, z), at2(ring(12, .8, .75, 3.35), .13, 1.17, .11, z), ...[0, 1, 2].map(i => at2([[-1, 0], [-.35, .5], [.35, -.5], [1, 0]], -.22, 1.2 - i * .055, .13, z))];
    const crack = (p, r = .02) => [lock(p, [r * .2, r, r * 1.2, r, r * .2], { n: 6, m: 16 }), glow, 'glow'];
    const body = put([[slab(1.18, .98, .66), paint(1, .49), 'stone', [0, 1.35, 0], [.03, 0, .02]], [slab(.86, .4, .54), paint(0, .2), 'stone', [0, .76, 0], [0, .06, -.02]], ...two(s => [[slab(.42, .36, .44), paint(0, .18), 'stone', [s * .27, .46, .02], [0, s * .1, s * .06]], [slab(.5, .24, .6), paint(0, .12), 'stone', [s * .3, .13, .08], [0, s * .14, 0]]]),
      ...doodles(), crack([[.5, 1.78, .2], [.42, 1.62, .33], [.5, 1.45, .325], [.4, 1.3, .33], [.47, 1.05, .32]]), crack([[-.55, 1.0, .29], [-.44, 1.08, .325], [-.36, .98, .32]], .015),
      ...Array.from({ length: 7 }, (_, i) => [lock([[0, 0, 0], [.03, -.1, .02], [0, -.2 - R() * .14, .03]], [.02, .016, .003], { n: 5, m: 6 }), hue(moss, '#8aa35a', R()), 'leaf', [-.5 + i * .16, 1.78, .27 + R() * .06]])]);
    const head = put([[slab(.72, .56, .54), paint(1, .28), 'stone', [0, .3, 0], [0, 0, -.03]], [slab(.82, .17, .2), paint(0, .09), 'stone', [0, .45, .24], [.12, 0, .02]], [slab(.56, .16, .3), paint(0, .08), 'stone', [0, .04, .13], [-.06, 0, 0]], [ball(.2, .125, .1, 22), '#07090e', 'plain', [0, .29, .2]], ...[-.13, 0, .13].map(x => [new THREE.BoxGeometry(.075, .065, .05), dark(c, .55), 'stone', [x, .115, .275]]),
      ...two(s => [[new THREE.CylinderGeometry(.042, .06, .4, 9), (x, y) => hue(chalk, '#b8bcc0', y < -.1 ? .6 : 0), 'plain', [s * .33, .68, -.02], [0, 0, -s * .42]], [new THREE.CylinderGeometry(.034, .042, .05, 9), '#ffffff', 'plain', [s * .42, .885, -.02], [.2, 0, -s * .42]]]), crack([[-.3, .52, .27], [-.24, .36, .28], [-.3, .22, .275]], .012)]);
    const eyes = [at(eye(.115, glow, d, { slit: .62, kind: 'stone', scowl: 0 }), 0, .3, .225)]; head.add(...eyes); at(head, 0, 1.7, .2);
    const arms = two(s => [at(put([[slab(.54, .5, .56), paint(1, .25), 'stone', [s * .1, .06, 0], [0, 0, s * .28]], [slab(.26, .42, .28), paint(0, .21), 'stone', [s * .14, -.4, .03], [-.1, 0, 0]], [slab(.52, .5, .54), paint(0, .25), 'stone', [s * .17, -.86, .1], [0, s * .2, 0]], crack([[s * .02, -.17, .1], [s * .14, -.18, .15], [s * .24, -.17, .1]], .022), crack([[s * .04, -.61, .14], [s * .16, -.62, .19], [s * .26, -.61, .14]], .022), ...[-.1, .03, .16].map((x, i) => [new THREE.CylinderGeometry(.036, .042, .2, 8), [chalk, '#ffd7a0', '#a9dcff'][i], 'plain', [s * .17 + x * 1.15, -1.03, .34], [1.25, 0, 0]])]), s * .74, 1.68, .02)]);
    return { body, head, arms, wings: [], eyes, sparks: ['#dff2ff', '#8fd8ff'], heavy: true };
  },
};

return {
  list,
  make(id) { const was = LIFE.fine(), P = LIFE.keep('beast-' + id, () => make[id]()), g = new THREE.Group(), hull = new THREE.Group(); hull.add(P.body, P.head, ...P.arms, ...P.wings); g.add(hull); LIFE.setFine(was);
    const rest = new Map([P.body, P.head, ...P.arms, ...P.wings].map(o => [o, { p: o.position.clone(), r: o.rotation.clone() }])); g.userData = { ...P, id, hull, rest, info: list.find(q => q.id === id), wink: 0 }; return g; },
  pose(g, { t = 0, charge = 0, hit = 0, gone = 0, look = [0, 0], cast = 0 } = {}) {
    const P = g.userData, H = P.hull, S = Math.sin, w = S(t * 2.1), mad = charge * charge; for (const [o, r] of P.rest) { o.position.copy(r.p); o.rotation.copy(r.r); }
    const beat = P.fly ? t * (9 + charge * 7 + gone * 14) : t * 2.4;
    // breathing, a lean back when struck, a swell when its own spell grows
    const puff = 1 + mad * .16 + S(t * (P.heavy ? 1.3 : 2.1)) * (P.soft ? .035 : .012), sq = hit * (P.heavy ? .06 : .2); H.scale.set(puff * (1 + sq), (P.soft ? 1 / Math.sqrt(puff) * (1 + mad * .22) : puff) * (1 - sq), puff * (1 + sq)); H.rotation.set(-hit * (P.heavy ? .16 : .34), S(t * .7) * .05, S(t * 34) * mad * .02); H.position.set(0, P.fly ? P.info.sky + S(beat) * .06 : 0, -hit * .22);
    P.head.rotation.x += -look[1] * .3 + w * .02 - cast * .3; P.head.rotation.y += look[0] * .5 + S(t * .83) * .12; P.head.rotation.z += S(t * .6) * .06; if (!P.soft) P.head.position.y += w * .012;
    P.arms.forEach((a, i) => { const s = i ? -1 : 1; a.rotation.x += S(t * 1.7 + i) * .07 - mad * 1.1 - cast * 1.2; a.rotation.z += s * (.1 + S(t * 1.3 + i * 2) * .05 + mad * .5 + hit * .5); });
    P.wings.forEach((a, i) => { const s = i ? -1 : 1; if (P.fly) { a.rotation.z += s * (S(beat) * .62 - .05); a.rotation.y += -s * (.2 + Math.cos(beat) * .22); } else { a.rotation.y += s * (.35 - mad * .5 + S(t * 1.6) * .1); a.rotation.z += s * (S(t * 1.6) * .05 + mad * .25 + hit * .4); } });
    if (P.tail) { P.tail.rotation.y = S(t * 1.9) * .22; P.flame.scale.set(1 + S(t * 17) * .1 + mad * .7, 1 + S(t * 13 + 1) * .16 + mad * .9, 1 + mad * .7); }
    P.runes?.forEach((r, i) => { const a = t * (.35 + charge) + i * 1.571; r.position.set(S(a) * .33, .5 + i * .17 + S(t * .9 + i * 2) * .07, Math.cos(a) * .27 + .05); r.rotation.y = S(t * .5 + i) * .5; });
    const shut = hit > .25 || S(t * .97 + 1) > .99 ? 1 : 0; for (const e of P.eyes) { const u = e.userData; u.lid.rotation.x = shut ? .75 : -.62 + mad * .3 - gone * .3; u.lid.rotation.z = u.side * u.scowl * (1 + mad * .6) * (1 - gone * 1.6); u.e.rotation.set(-look[1] * .25, look[0] * .35 + S(t * .5) * .08, 0); }
  },
};
})();
