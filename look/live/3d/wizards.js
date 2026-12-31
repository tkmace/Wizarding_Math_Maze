// The five wizards, for every game. Change a wizard here, run tools/make.js, and all the games have it (see README.md).
// Everything sits in one box, WIZ, so that no name in here clashes with a game's own. Needs THREE and ../engine/lifelike.js.
//
// Each wizard has a body, a head (with what is worn on it), two arms, two legs and a staff, so that a game can move them.
// makeWizard(k, wind, hat)  k = 0 fire, 1 ice, 2 stone, 3 thorn, 4 storm. A group about 2.3 tall that stands on y = 0 and looks along +z.
//                           wind: how much further the robe blows back, for a picture of a wizard on the move.
//                           hat: false leaves off what the wizard wears on the head.
// userData                  { k, body, head, arms: [left, right], legs: [left, right], prop, glow }
// poseWizard(w, name, t)    'stand', 'walk' (with t from 0 to 1), 'march' (a walk with the staff leading), 'ready' (standing, staff forward), 'aim' (t from 0 to 1), 'cast' or 'cheer'.
// makeThing(k)              what wizard k wears, on its own, so a capybara can try it on. It sits on a head about .45 wide with its middle at 0.
// makeSpell(k)              the tip of the staff on its own: flame, snowflake, crystal, bud, bolt.
// How fine the shapes are is set with LIFE.setFine: a game uses fewer points than a picture.
//
// Their names are in names.js, in the same folder.
//
// Every wizard here is made of parts that can also be mixed: face, hair(colours), whiskers(colours), cloth (the colours of the robe),
// body, thing, prop and glow. avatar.js, beside this file, builds a child's own wizard out of them.
const WIZ = (() => {
const { TAU, clamp, sm, lerp, hue, mixc, two, grid, spline, lock, ball, gown, put, place, seam } = LIFE;
const G2 = (x, y, cx, cy, sx, sy) => Math.exp(-((x - cx) ** 2) / (2 * sx * sx) - ((y - cy) ** 2) / (2 * sy * sy));
// ---------- a sculpted head, about 1 tall, looking along +z ----------
// o: skin, blush, lip, iris, jaw (0 round to 1 narrow), nose (size), old (0 to 1: hollow cheeks, bags and lines), eye (size)
function headShape(o) {
  return (x, y, z) => { let X = x * .4, Y = y * .5, Z = z * .43; const low = sm(.05, -1, y), f = sm(-.1, .55, z), old = o.old || 0, N = o.nose || 1, w = o.wide || 1;
    X *= (1 - low * (.18 + .26 * (o.jaw ?? .5))) * w; Z *= 1 - low * .1; if (z < 0) Z *= 1.06; Z *= 1 - .07 * f;
    const e = .155 * w; let d = 0;
    d += .022 * (G2(Math.abs(X), Y, e, .135, .1, .035)); d -= .062 * G2(Math.abs(X), Y, e, .045, .075, .055); d += .012 * (o.smile ?? 1) * G2(Math.abs(X), Y, .17, -.13, .05, .03);
    d += .05 * N * G2(X, Y, 0, .03, .032, .085) + .105 * N * G2(X, Y, 0, -.075, .042, .04) + .036 * N * G2(Math.abs(X), Y, .05, -.09, .026, .022);
    d += .03 * G2(Math.abs(X), Y, .2, -.08, .075, .06) * (1 - old * .4) - .03 * old * G2(Math.abs(X), Y, .2, -.2, .06, .07);
    const m = Y - 2.6 * X * X; d += .03 * G2(X, Y, 0, -.205, .1, .045) + .012 * G2(X, m, 0, -.195, .06, .012) + .016 * G2(X, m, 0, -.237, .05, .014) - .028 * G2(X, m, 0, -.215, .09, .007) - .014 * G2(Math.abs(X), Y, .112, -.182, .014, .018);
    d -= .014 * G2(X, Y, 0, -.275, .06, .018); d += .04 * G2(X, Y, 0, -.36, .075, .05);
    d -= old * .012 * (G2(Math.abs(X), Y, .12 + (-.1 - Y) * .3, -.15, .012, .07) + G2(X, Y, 0, .24, .16, .006) + G2(X, Y, 0, .285, .14, .006));
    Z += d * f; return [X, Y, Z]; };
}
function head(o) {
  const S = headShape(o), geo = grid((u, v) => { const t = 1 - 2 * u, a = Math.sign(t) * Math.pow(Math.abs(t), 1.7) * Math.PI, w = 2 * v - 1.04, b = clamp(.52 + (.62 * w + .38 * w * w * w) * .5) * Math.PI; return S(Math.sin(a) * Math.sin(b), Math.cos(b), Math.cos(a) * Math.sin(b)); }, 190, 170, { size: [4, 1.2] }), w = o.wide || 1, E = o.eye || 1, ex = .155 * w, r = .082 * E, ez = .3 + (.082 - r) * .6, ey = .045;
  const skin = (x, y, z) => { const c = new THREE.Color(o.skin); if (z > .1) { c.lerp(new THREE.Color(o.blush), .55 * G2(Math.abs(x), y, .215, -.1, .06, .045) + .3 * G2(x, y, 0, -.08, .04, .035)); c.lerp(new THREE.Color(o.lip), .85 * (Math.abs(x) < .1 ? sm(.034, .02, Math.abs(y + .216 - 2.6 * x * x)) * sm(.095, .06, Math.abs(x)) : 0)); c.multiplyScalar(1 - .22 * G2(Math.abs(x), y, ex, .045, .085, .06)); if (o.freckles) for (const [fx, fy] of o.freckles) if (Math.hypot(Math.abs(x) - fx, y - fy) < .0085) c.lerp(new THREE.Color(o.freckle || '#b5602f'), .6); } return c; };
  const iris = (x, y, z) => { const a = Math.acos(clamp(z / r, -1, 1)); return a < .31 ? '#0b0706' : a < .7 ? hue(o.iris, '#1a100a', sm(.56, .7, a)).lerp(new THREE.Color('#fff2c8'), .28 * sm(.6, .34, a) * (y < 0 ? 1 : .2)) : hue('#fffaf2', '#d9b9a8', sm(.9, 1.5, a)); };
  // lids: the edges of the opening, from the inner to the outer corner (a: -1 to 1). Without o.lids both run level, as on the five wizards
  const L = o.lids, edge = (mid, a, by) => L ? lerp(mid, L.corner ?? .5, Math.pow(clamp(Math.abs(a) / .6), 1.9) * by) : mid, shutNow = (o.open ?? 1) < -1;
  const low = a => L ? edge(L.low, a, L.almond) : .7, high = (t, a) => L ? (shutNow ? low(a) + .012 : Math.min(low(a), edge(t, a, L.almond))) : t;
  const shell = (f, k) => grid((u, v) => { const q = u * 2 - 1, a = -q * Math.PI * .625, b = f(q, v) * Math.PI; return [Math.sin(a) * Math.sin(b) * r * k, Math.cos(b) * r * k, Math.cos(a) * Math.sin(b) * r * k]; }, 44, 14, { closed: false });
  const lid = (from, to, k) => grid((u, v) => { const a = -(u * 1 - .5) * Math.PI * 1.25, b = lerp(from, to, v) * Math.PI; return [Math.sin(a) * Math.sin(b) * r * k, Math.cos(b) * r * k, Math.cos(a) * Math.sin(b) * r * k]; }, 30, 12, { closed: false });
  const rows = [[geo, skin, 'skin']];
  rows.push(...two(s => { const at = [s * ex, ey, ez], open = o.open ?? 1, t = L ? L.high : .345 - .075 * open, tilt = s * (L ? L.tilt : o.slant ?? -.08), turn = [0, s * .12, tilt]; return [
    [eyeball(r), iris, 'eye', at, [-.02, s * .06, 0]], ...(open < -1 ? [] : [[ball(r * .17), '#ffffff', 'glow', [at[0] + r * .3, ey + r * (L ? .24 - Math.max(0, L.high - .3) * 1.6 : .34), ez + r * (L ? .98 : .9)]]]),
    ...(L ? [[shell((q, v) => high(t, q) * v, 1.1), hue(o.skin, o.shade || '#9c5a45', .22), 'skin', at, turn], [shell((q, v) => lerp(low(q), 1, v), 1.07), hue(o.skin, '#9c5a45', .12), 'skin', at, turn]] : [[lid(0, t, 1.1), hue(o.skin, o.shade || '#9c5a45', .22), 'skin', at, [0, s * .12, tilt]], [lid(.7, 1, 1.07), hue(o.skin, '#9c5a45', .12), 'skin', at, [0, s * .12, 0]]]),
    [lock(Array.from({ length: L ? 11 : 7 }, (_, j, i = L ? j * .6 : j) => { const a = (i / 6 - .5) * 2.2, b = high(t, -a / (Math.PI * .625)) * Math.PI; return [Math.sin(a) * Math.sin(b) * r * 1.13, Math.cos(b) * r * 1.13 - Math.abs(i - 3) * .002, Math.cos(a) * Math.sin(b) * r * 1.13]; }), o.lashes ? [.004, .012, .011, .012, .004] : [.003, .006, .006, .006, .003], { n: 8, m: 22 }), o.lash || '#2a1510', 'leather', at, [0, s * .12, tilt]],
    ...(o.lashes ? [0, 1, 2].map(i => [lock([[0, 0, 0], [s * .012, .006, .01], [s * .024, .02, .01]], [.005, .004, .001], { n: 6, m: 8 }), '#2a1510', 'leather', [at[0] + s * (r * (.72 + i * .14)), ey + r * (.62 - i * .26), ez + r * (.72 - i * .2)]]) : []),
    [lock([[s * (ex - .085), .155 + (o.brow?.[1] || 0), .39], [s * ex, .18 + (o.brow?.[2] ?? .012), .39], [s * (ex + .1), .15 + (o.brow?.[3] || 0), .31]], o.brow?.[4] || [.012, .02, .006], { ridge: .25, n: 14, flat: .7 }), o.brow?.[0] || o.hair, 'hair'],
    [ball(.05, .085, .04, 16), (x, y, z) => hue(o.skin, o.blush, .35), 'skin', [s * .375 * w, 0, -.01], [0, s * .5, s * -.12]],
  ]; }));
  return rows;
}
const eyeball = r => grid((u, v) => { const a = u * TAU, b = Math.pow(v, 1.3) * Math.PI; return [Math.cos(a) * Math.sin(b) * r, Math.sin(a) * Math.sin(b) * r, Math.cos(b) * r]; }, 50, 60);
// A hand, wrist at 0 and fingers down. grip: 0 hangs open, 1 closed round a staff
const hand = (s, skin, grip) => { const rows = [[ball(.052, .07, .034, 20), skin, 'skin', [0, -.055, 0]], [lock([[0, .05, 0], [0, -.03, 0]], [.04, .042], { n: 14 }), skin, 'skin']];
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .026, L = [.075, .088, .083, .064][i], g = grip; const p = g ? [[x, -.1, .008], [x, -.13, .045], [x, -.105, .085], [x, -.07, .08]] : [[x, -.1, 0], [x * 1.15, -.1 - L * .5, .012], [x * 1.2, -.1 - L * .85, .026], [x * 1.2, -.1 - L, .042]]; rows.push([lock(p, [.0155, .0155, .014, .008], { n: 10, m: 14 }), skin, 'skin']); }
  rows.push([lock(grip ? [[s * -.04, -.04, .01], [s * -.06, -.07, .045], [s * -.03, -.085, .075]] : [[s * -.04, -.035, .01], [s * -.066, -.075, .025], [s * -.07, -.115, .035]], [.02, .018, .009], { n: 10, m: 12 }), skin, 'skin']); return rows; };
// hair close to the skull, so no skin shows between the locks
const cap = (c, y = .13, z = -.075, k = 1) => [ball(.405 * k, .4, .415, 44), c, 'hair', [0, y, z]];
// hair in many locks. a in turns from the front; each lock starts at the parting, goes over the skull and hangs in waves
function mane({ n = 15, from = .13, to = .87, len = 1, colors, rows = 2, wave = .045, thick = .085, top = .47, out = 1.12, front = 0, seed = 1, wide = 1 }) {
  let q = seed; const R = () => (q = (q * 16807) % 2147483647) / 2147483647; const list = [];
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const t = (i + (r % 2) * .5 + (R() - .5) * .4) / (n - (r % 2 ? 0 : 1)); if (t > 1) continue; const a = lerp(from, to, t) * TAU, sx = Math.sin(a), cz = Math.cos(a), L = len * (.86 + R() * .28) * (r ? .84 : 1), O = out + r * .07, pts = [];
    const side = Math.sign(sx) || 1, start = [side * .015, top + r * .012, .02 - .16 * (1 - cz) / 2]; pts.push(start);
    pts.push([sx * .26 * wide, top - .06 + r * .015, cz * .27 - .03]); pts.push([sx * .39 * O * wide, .19, cz * .41 * O - .02]); pts.push([sx * .42 * O * wide, -.04, cz * .43 * O - .03]);
    const steps = Math.max(2, Math.round(L / .2)), ph = R() * 6; for (let k = 1; k <= steps; k++) { const y = -.04 - L * k / steps, w = Math.sin(ph + k * 1.5) * wave, g = 1 + .1 * Math.sin(k * 1.2 + ph) + k * .02; pts.push([sx * .44 * O * g * wide + cz * w, y, cz * .43 * O * g - .03 - sx * w + (cz > 0 ? -k * .02 : 0)]); }
    const T = thick * (.8 + R() * .45); list.push([lock(pts, [T * .35, T * .95, T * 1.1, T * 1.1, T, T * .85, T * .55, .006], { n: 16, m: pts.length * 6, ridge: .16, k: 3, flat: .62, twist: (R() - .5) * 2 }), ((c) => (x, y, z, u, v) => hue(c, colors[colors.length - 1], .35 * sm(.55, 1, v)))(colors[Math.floor(R() * (colors.length - 1))]), 'hair']); }
  return list;
}
const beard = ({ colors, len = .5, wide = 1, n = 11, wave = .03, seed = 3, thick = .06, rows = 2, y = -.17 }) => { let q = seed; const R = () => (q = (q * 16807) % 2147483647) / 2147483647, out = [];
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const t = (i + (r ? .5 : 0)) / (n - 1) * 2 - 1; if (Math.abs(t) > 1.02) continue; const a = t * 1.25, sx = Math.sin(a), cz = Math.cos(a), L = len * (1 - .5 * t * t) * (.85 + R() * .3) * (r ? .8 : 1), y0 = lerp(y - .055, .02, Math.pow(Math.abs(t), 1.5)), O = 1 + r * .1, ph = R() * 6;
    const pts = [[sx * .33 * wide, y0, cz * .36 * O]]; for (let k = 1; k <= 4; k++) pts.push([sx * .33 * wide * O * (1 - k * .13) + Math.sin(ph + k * 1.7) * wave, lerp(y0, -.36, .3) - L * k / 4, cz * .37 * O + .035 * Math.sin(k * .8) + .015 * r]);
    const T = thick * (.85 + R() * .4); out.push([lock(pts, [T * .6, T, T * 1.05, T * .7, .005], { n: 14, m: 30, ridge: .16, k: 3, flat: .65 }), colors[Math.floor(R() * colors.length)], 'hair']); }
  return out; };
const tache = (c, up = 0, big = 1) => two(s => [[lock([[s * .008, -.155, .455], [s * .08 * big, -.175, .445], [s * .17 * big, -.2 + up * .05, .39], [s * .24 * big, -.2 + up * .14, .33]], [.018 * big, .034 * big, .024 * big, .004], { ridge: .2, k: 3, n: 14 }), c, 'hair']]);
// cloth folds: deep at the hem, none at the waist, never quite regular
const folds = (deep, n, waist, hem, seed = 0) => (a, v) => { const k = Math.pow(1 - v, .9) * sm(1, .45, v); return deep * k * (Math.sin(a * n + Math.sin(a * 2 + seed) * 1.4 + (1 - v) * .8) * .7 + Math.sin(a * (n * 2 - 1) + seed + v * 3) * .3); };
const shaded = (c, dark, f, band = []) => (x, y, z, u, v) => { const t = 1 - v, a = u * TAU, k = f(a, t); const col = hue(c, dark, clamp(.42 - k * 6.5) * .85); for (const [lo, hi, bc] of band) if (t >= lo && t < hi) return hue(bc, dark, clamp(.3 - k * 5) * .6); return col; };

// ---------- the build ----------
// Every wizard is made at one size and then set to FIT, so that hats, cards and boards made for them still fit.
const HS = 1.2, NECK = 1.32, W = 1.06, EYE = 1.34, FIT = .99, HEAD = NECK + .43 * HS, y = t => t * NECK / 1.5, w = W;
const seamed = (g, n) => { const nu = Math.max(6, Math.round(n * LIFE.fine())), nv = Math.max(2, Math.round(Math.round(n * .7) * Math.max(LIFE.fine(), .34))); seam(g, nu, nv, true); };
// blow(): the wind takes the cloth back, most at the hem
const blow = (wind, by = .05) => yy => -(by + wind) * Math.pow(clamp(1 - yy / y(.95)), 2);
const body = ({ main, dark, bands = [], hem = .03, girth = 1, f = folds(.12, 6, .9, 0, 2), kind = 'velvet', wind = 0 }) => { const w = W * girth; return [[gown([[hem, .47 * w], [y(.3), .42 * w], [y(.62), .345 * w], [y(.86), .285 * w], [y(1.05), .29 * w], [y(1.24), .3 * w], [y(1.36), .275 * w], [y(1.45), .17 * w], [y(1.53), .1 * w]], { fold: f, n: 180, m: 90, z: blow(wind) }), shaded(main, dark, f, bands), kind]]; };
const belt = (c, m, girth = 1, r = .29) => { const w = W * girth; return [[gown([[y(.83), (r + .005) * w], [y(.88), (r + .004) * w], [y(.94), (r + .006) * w]], { n: 90, m: 10 }), c, 'leather'], [new THREE.TorusGeometry(.055, .014, 7, 20), m, 'metal', [0, y(.885), (r + .012) * w * .8]]]; };
// panel(): a strip of cloth down the front
const panel = (top, low, r0, r1, wide, girth, color, wind = 0) => { const w = W * girth, z = blow(wind); return [grid((u, v) => { const yy = lerp(top, low, v), r = lerp(r0, r1, sm(0, 1, v * (r0 < .28 ? v : 1))) * w, a = (u - .5) * wide; return [Math.sin(a) * r, yy, Math.cos(a) * r * .815 + .034 + z(yy)]; }, 40, 60, { closed: false, size: [.6, 2] }), color, 'cloth']; };
// limb(): an arm hanging from the shoulder at 0, bent a little at the elbow, with a wide sleeve, a cuff and a hand
const HAND = [.045, -.5, .17];
const limb = (s, sleeve, cuff, skin, grip, f = .14) => { const P = [[0, .02, 0], [s * .03, -.14, 0], [s * .045, -.29, .02], [s * .045, -.4, .08], [s * .045, -.47, .145]], end = P[4], turn = [-.55, 0, 0]; return [
  [lock(P, [.09, .1, .1, f * .74, f], { n: 40, m: 30, ridge: .045, k: 4 }), (x, yy, z, u, v) => hue(sleeve, '#1a0a14', .24 * (.5 + .5 * Math.sin(u * 25)) + .06), 'velvet'], [ball(.1, .09, .1, 20), hue(sleeve, '#1a0a14', .15), 'velvet', [0, .01, 0]],
  [lock([P[3].map((q, i) => lerp(q, end[i], .7)), end, end.map((q, i) => q + (q - P[3][i]) * .06)], [f * .99, f * 1.12, f * 1.1], { n: 40, m: 8, ridge: .045, k: 4 }), cuff, 'cloth'], [ball(f * .97, .012, f * .97, 30), hue(sleeve, '#120810', .78), 'cloth', P[3].map((q, i) => lerp(q, end[i], .62)), [.98, 0, 0]], [lock([P[3], end, [end[0], end[1] - .02, end[2] + .02]], [.05, .046, .045], { n: 18, m: 8 }), skin, 'skin'],
  ...place(hand(s, skin, grip), [end[0], end[1] + .01, end[2]], 1.3, turn)]; };
const leg = ([c, cuff, tights], s) => [[lock([[0, 0, 0], [0, -.2, .01], [0, -.34, 0]], [.1, .085, .075], { n: 20 }), tights, 'cloth'], [lock([[0, -.17, -.01], [0, -.33, -.012], [0, -.46, 0]], [.1, .085, .085], { n: 24, ridge: .03 }), c, 'leather'],
  [ball(.085, .075, .17, 26), c, 'leather', [s * .015, -.434, .085], [.05, s * .15, 0]], [ball(.09, .02, .18, 20), '#2a1710', 'leather', [s * .015, -.484, .085], [0, s * .15, 0]], [gown([[-.205, .108], [-.17, .12], [-.13, .112]], { squash: 1, n: 40, m: 10 }), cuff, 'fur', [0, 0, -.01]]];
// staff(): held at 0
const LOW = -.72, TOP = .36, staff = (c, r = .026) => [[lock([[.01, LOW, .02], [-.012, -.3, .005], [.012, .05, 0], [0, TOP, 0]], [r * .8, r, r * .95, r * 1.35], { n: 20, m: 44, ridge: .12, k: 3 }), c, 'wood']];
  const crystal = (r, h, n = 6) => { const g = shardGeo(r, h, n).toNonIndexed(); g.computeVertexNormals(); return g; }, shardGeo = (r, h, n) => new THREE.LatheGeometry([[.001, 0], [r * .86, h * .04], [r, h * .5], [r * .55, h * .82], [.001, h]].map(p => new THREE.Vector2(...p)), n);
  const rockGeo = (a, b, c, seed) => { const n = 30, g = ball(a, b, c, n), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .13 * Math.sin(x * 17 / a * .3 + seed) * Math.cos(y * 5 / b + seed * 2) + .09 * Math.sin(z * 6 / c + seed * 3); p.setXYZ(i, x * k, y * k, z * k); } seamed(g, n); return g; };
  // a band of fur round a hem or a collar: a soft roll with uneven tufts
  const furBand = (r, y, t, sq = .815, z = 0) => { const g = grid((u, v) => { const a = u * TAU, b = -v * TAU, k = t * (1 + .16 * Math.sin(a * 23 + b * 2) * Math.sin(a * 11) + .12 * Math.sin(b * 5 + a * 37)), R = r + Math.cos(b) * k; return [Math.sin(a) * R, y + Math.sin(b) * k * 1.05, Math.cos(a) * R * sq + z]; }, 200, 22, { size: [6, 1] }); return [g, (x, yy, zz, u, v) => hue('#fbfcfe', '#c3d2e2', .5 * (.5 + .5 * Math.sin(u * 230 + v * 20)) * .7), 'fur']; };
  const leafGeo = (l, w) => grid((u, v) => { const k = Math.sin(Math.PI * Math.pow(v, .75)) * w, x = (u - .5) * 2; return [x * k, -v * l, .03 * Math.sin(v * 3) - Math.abs(x) * k * .35 + .012 * Math.cos(x * 9)]; }, 18, 24, { closed: false, size: [w * 3, l * 2] });
  const boltGeo = (k, d) => { const h = new THREE.Shape(); [[.02, .42], [.2, .42], [.09, .1], [.24, .1], [-.1, -.42], [-.01, -.06], [-.17, -.06]].forEach(([x, y], i) => h[i ? 'lineTo' : 'moveTo'](x * k, y * k)); return new THREE.ExtrudeGeometry(h, { depth: d, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 3 }).translate(0, 0, -d / 2); };

// one flower with a yellow heart
const flower = (p, a, c, z) => [...Array.from({ length: 6 }, (_, i) => { const b = i / 6 * TAU; return [ball(z * .55, z * .62, z * .16, 18), (x, yy) => hue(c, '#c2487c', .25 * sm(-.01, -z * .5, yy)), 'leaf', [p[0] + Math.cos(a) * Math.sin(b) * z * .72, p[1] + Math.cos(b) * z * .72, p[2] - Math.sin(a) * Math.sin(b) * z * .72], [0, a, 0]]; }), [ball(z * .34, z * .34, z * .28, 18), '#f0b52c', 'fur', [p[0] + Math.sin(a) * .012, p[1], p[2] + Math.cos(a) * .012]]];
  const hat = (q = {}) => { const c = q.hat || q.second || '#7a1c40', d = q.brim || '#2c0814', wav = a => .035 * Math.sin(a * 2 + .6) + .022 * Math.sin(a * 3 + 2);
    const brim = grid((u, v) => { const a = u * TAU, r = lerp(.36, .82, v), y = .02 - .07 * v * v + wav(a) * v * 1.4; return [Math.sin(a) * r, y, Math.cos(a) * r * .96]; }, 110, 18), under = grid((u, v) => { const a = -u * TAU, r = lerp(.36, .82, v), y = .02 - .07 * v * v + wav(a) * v * 1.4 - .022 * (1 - v * .7); return [Math.sin(a) * r, y, Math.cos(a) * r * .96]; }, 110, 18);
    const pts = [[0, 0, 0], [0, .2, -.01], [-.02, .42, -.05], [-.09, .62, -.12], [-.24, .74, -.2], [-.42, .72, -.24], [-.53, .6, -.24]], cone = lock(pts, [.455, .37, .275, .2, .135, .08, .02], { n: 60, m: 110 }), p = cone.attributes.position; { const cc = spline(pts); for (let i = 0; i < p.count; i++) { const v = cone.attributes.st.getY(i), u = cone.attributes.st.getX(i), q = cc.getPoint(v), k = 1 + sm(.25, .5, v) * sm(1, .8, v) * (.09 * Math.sin(v * 58 + Math.sin(u * TAU) * 1.5)) + .02 * Math.sin(u * TAU * 3 + v * 9); p.setXYZ(i, q.x + (p.getX(i) - q.x) * k, q.y + (p.getY(i) - q.y) * k, q.z + (p.getZ(i) - q.z) * k); } cone.computeVertexNormals(); }
    const rows = [[brim, (x, y, z, u, v) => v > .94 ? '#a8763a' : hue(c, d, .35 * (1 - v) + .1), 'velvet'], [under, d, 'velvet'], [cone, (x, y, z, u, v) => hue(c, d, .12 + .4 * sm(.1, 0, v)), 'velvet'],
      [gown([[.015, .463], [.06, .452], [.115, .425]], { squash: 1, n: 80, m: 10 }), '#6b3a1c', 'leather'], ...[.02, .112].map(q => [gown([[q - .008, .462 - q * .28], [q, .472 - q * .28], [q + .008, .462 - q * .28]], { squash: 1, n: 80, m: 4 }), '#d9a13a', 'metal']),
      [new THREE.TorusGeometry(.062, .015, 10, 30), '#e0b050', 'metal', [0, .085, .455], [-.2, 0, 0]], [ball(.036, .044, .026, 18), '#ff5a1c', 'gem', [0, .085, .46], [-.2, 0, 0]], [ball(.06, .06, .06, 24), '#e0b050', 'metal', [-.555, .55, -.24]]];
    return place(rows, [0, .25, -.045], 1.12, [-.13, 0, .05]); };

const flame = (at, k = 1) => [[[[0, 0, 0], [.02, .12, 0], [-.05, .28, .01], [.03, .46, 0]], [.07, .13, .08, .003], '#ff5a14', '#f59a2e'], [[[.05, .02, .03], [.12, .12, .03], [.1, .24, .02], [.15, .34, .02]], [.03, .06, .04, .002], '#ff7a1c', '#f7b545'], [[[-.04, .02, .02], [-.1, .1, .02], [-.09, .2, .03], [-.13, .28, .02]], [.03, .055, .035, .002], '#ff7a1c', '#f7b545'], [[[0, .01, .06], [.01, .09, .09], [-.01, .2, .07]], [.045, .07, .003], '#ffd873', '#fff0c0']].map(([p, r, a, b]) => [lock(p, r, { n: 18, m: 24, ridge: .05 }), (x, y, z, u, v) => hue(b, a, sm(0, .7, v)), 'fire', at, [0, 0, 0], k]);
const dice = q => () => (q = (q * 16807) % 2147483647) / 2147483647, LEAVES = ['#4f8a35', '#6aa845', '#3b6f28', '#86bd55', '#577f2e'];
const WIZARDS = [
  { // ---------- fire ----------
    skin: '#f0b996', arm: .135, boots: ['#5a1a2c', '#e8d6bd', '#7a5548'],
    cloth: { main: '#ab2850', dark: '#3a0a1e', trim: '#d9a13a', second: '#7a1c40', deep: '#26060f', band: '#b8451c', brim: '#2c0814', sleeve: '#ab2850', cuff: '#d9a13a' },
    body: (wind, q = WIZARDS[0].cloth) => { const f = folds(.17, 7, .9, .2, 1), z = blow(wind, .08), { main, dark } = q;
    const sk = gown([[.2, .5 * w], [.34, .47 * w], [y(.6), .34 * w], [y(.86), .215 * w], [y(1), .225 * w], [y(1.2), .27 * w], [y(1.36), .255 * w], [y(1.45), .15 * w], [y(1.52), .085 * w]], { fold: f, n: 190, m: 90, z });
    const cf = (a, v) => .035 * Math.sin(a * 9 + 1) * (1 - v) + .02 * Math.sin(a * 5);
    return [
      [sk, shaded(main, dark, f, [[.0, .035, q.trim], [.05, .062, q.trim], [.062, .1, q.band || q.second], [.1, .112, q.trim]]), 'velvet'],
      // a corset belt with a buckle, and a potion on a cord
      [gown([[y(.8), .245 * w], [y(.88), .236 * w], [y(.97), .238 * w]], { n: 60, m: 14 }), '#4a2414', 'leather'], ...[y(.815), y(.955)].map(h => [gown([[h - .008, .246 * w], [h, .252 * w], [h + .008, .246 * w]], { n: 60, m: 4 }), '#c9973f', 'metal']),
      [new THREE.TorusGeometry(.05, .013, 10, 28), '#e0b050', 'metal', [0, y(.885), .196 * w]], [ball(.03, .036, .02, 16), '#ff5a1c', 'gem', [0, y(.885), .2 * w]],
      [lock([[.2 * w, y(.85), .12], [.235 * w, y(.76), .15], [.24 * w, y(.7), .16]], [.007, .007], { n: 8 }), '#6a4424', 'leather'], [ball(.055, .055, .055, 22), '#1f9e80', 'gem', [.245 * w, y(.7) - .07, .17]], [lock([[.245 * w, y(.7) - .03, .17], [.245 * w, y(.7) + .01, .17]], [.02, .022], { n: 14 }), '#c9ece0', 'eye'],
      // a short cape, pinned at the front
      [gown([[y(1.1), .4 * w], [y(1.2), .385 * w], [y(1.33), .33 * w], [y(1.44), .2 * w], [y(1.53), .11 * w], [y(1.57), .13 * w]], { fold: cf, n: 130, m: 34, squash: .78 }), shaded(q.second, q.deep, cf, [[0, .05, q.trim]]), 'velvet'],
      [ball(.045, .05, .025, 20), '#e0b050', 'metal', [0, y(1.42), .19 * w]], [ball(.028, .032, .022, 18), '#ff5a1c', 'gem', [0, y(1.42), .208 * w]]]; },
    face: { skin: '#f0b996', blush: '#e2715c', lip: '#b8403f', iris: '#5f8f3c', hair: '#a8430f', jaw: .5, nose: .78, eye: EYE, lashes: true, brow: ['#a8430f', .034, .034, -.012, [.009, .016, .004]], freckles: [[.1, -.02], [.14, -.05], [.18, -.03], [.21, -.07], [.12, -.075], [.24, -.035], [.165, 0]] },
    shades: ['#c4520f', '#a63d0a', '#dc6a18', '#b5480d', '#f0923a'],
    // hair(shades, { young, hatted }): young leaves out the plain cap under the locks (avatar.js has its own, with a hairline), hatted leaves out what would come through a hat
    hair: (c, { young } = {}) => [...(young ? [] : [cap(c[3], .13, -.075)]), ...mane({ n: 17, rows: 3, len: .85, colors: c, thick: .075, wave: .06, from: .15, to: .85, out: 1.06, seed: 11 }), ...mane({ n: 5, rows: 1, len: .3, colors: c, thick: .06, wave: .03, from: .1, to: .17, out: 1.04, seed: 5 }), ...mane({ n: 5, rows: 1, len: .3, colors: c, thick: .06, wave: .03, from: .83, to: .9, out: 1.04, seed: 8 })],
    thing: hat,
    prop: () => [...staff('#5b3820', .027), [gown([[0, .045], [.05, .075], [.1, .085]], { squash: 1, n: 40, m: 8 }), '#8a6a34', 'metal', [0, TOP - .03, 0]]],
    glow: () => flame([0, TOP + .04, 0], .95),
  },
  { // ---------- ice ----------
    skin: '#ecc3b0', arm: .15, boots: ['#1c4f86', '#f4f7fb', '#5f86a8'],
    cloth: { main: '#2f7fbe', dark: '#0d2c52', trim: '#cfe3f2', second: '#9ccbe8', deep: '#5f9cc9', hat: '#2a68a6', brim: '#0d2c52', sleeve: '#2f7fbe', cuff: '#eaf1f8' },
    body: (wind, c = WIZARDS[1].cloth) => { const f = folds(.11, 6, .9, 0, 2), z = blow(wind)(.06); return [...body({ main: c.main, dark: c.dark, f, wind, bands: [[.07, .078, c.trim], [.09, .105, c.trim]] }), furBand(.47 * w, .065, .062, .815, z), panel(y(1.38), .12, .27, .475, .62, 1, (x, yy, q, u, v) => Math.abs(u - .5) > .4 ? c.trim : hue(c.second, c.deep, .5 + .5 * Math.sin(v * 9)), wind), ...belt('#dfe9f2', '#c9d7e4'), furBand(.23 * w, y(1.42), .075, .85)]; },
    face: { skin: '#ecc3b0', blush: '#e58b7d', lip: '#c07a70', iris: '#3f8fc4', hair: '#f3f6fa', jaw: .3, nose: 1.15, eye: EYE * .84, open: .5, old: .8, brow: ['#eef3f8', .0, .03, -.02, [.018, .032, .008]] },
    shades: Object.assign(['#f3f6fa', '#e2eaf3', '#ffffff', '#d5e0ec', '#eef3f9'], { cap: '#e9eef5', lip: '#f6f9fc' }),
    hair: (c, { young } = {}) => [...(young ? [] : [cap(c.cap || c[1], .16, -.05)]), ...mane({ n: 15, rows: 2, len: .72, colors: c, thick: .075, wave: .035, from: .16, to: .84, out: 1.05, seed: 21 })],
    whiskers: c => [...beard({ colors: c, len: .74, n: 11, rows: 3, thick: .07, seed: 5 }), ...tache(c.lip || c[0], 0, 1.15)],
    thing: () => [...place([[gown([[0, .43], [.04, .45], [.085, .445]], { squash: 1, n: 70, m: 8 }), '#d5ecf8', 'gem'], ...Array.from({ length: 13 }, (_, i) => { const a = i / 13 * TAU, big = i % 2 ? 0 : 1, h = [.3, .17][1 - big] * (1 + .45 * Math.max(0, Math.cos(a))); return [crystal(big ? .055 : .04, h), i % 2 ? '#8fd4f5' : '#d2f0ff', 'gem', [Math.sin(a) * .44, .07, Math.cos(a) * .44], [Math.cos(a) * .16, 0, -Math.sin(a) * .16]]; }), [ball(.045, .055, .028, 18), '#2f6fd8', 'gem', [0, .045, .458]]], [0, .225, -.03], 1.02, [-.1, 0, 0])],
    prop: () => [...staff('#c5dbe8', .024), [ball(.045, .05, .045, 22), '#3f8fd0', 'gem', [0, TOP + .02, 0]]],
    glow: () => [...[0, 1, 2].flatMap(i => [0, 1].flatMap(j => { const a = i * Math.PI / 3 + j * Math.PI + Math.PI / 6; return [[crystal(.03, .25), '#d9f3ff', 'gem', [0, TOP + .27, 0], [0, 0, a]], ...[1, -1].map(q => [crystal(.02, .1), '#aee4fb', 'gem', [-Math.sin(a) * .14, TOP + .27 + Math.cos(a) * .14, 0], [0, 0, a + q * .85]])]; }))],
  },
  { // ---------- stone ----------
    skin: '#c98f66', arm: .155, wide: 1.17, boots: ['#4a3f52', '#b49ad0', '#6f5f52'],
    cloth: { main: '#6f5a48', dark: '#241a13', trim: '#c9a24a', second: '#6b4699', deep: '#2d1a48', panel: '#5d3c88', sleeve: '#7d6652', cuff: '#6b4699' },
    body: (wind, c = WIZARDS[2].cloth) => { const G = 1.17, w = W * G, f = folds(.09, 5, .9, 0, 4), moss = '#6f9a45'; return [...body({ main: c.main, dark: c.dark, girth: G, f, wind, kind: 'cloth', bands: [[0, .05, c.second], [.05, .06, c.trim], [.085, .095, c.trim]] }), ...belt('#3b2618', '#b9924a', G), panel(y(.86), .16, .295, .455, .5, G, (x, yy, q, u, v) => Math.abs(u - .5) > .38 || v > .94 ? c.trim : c.panel || c.second, wind), ...two(s => [[rockGeo(.2, .15, .19, s + 2), '#8c8593', 'stone', [s * .33 * w, y(1.38), 0], [0, .4, s * -.3]], [rockGeo(.12, .1, .12, s + 5), '#777080', 'stone', [s * .4 * w, y(1.25), .06], [.3, 0, s * -.5]], [rockGeo(.15, .045, .14, 3), moss, 'fur', [s * .33 * w, y(1.38) + .125, -.01], [0, 0, s * -.3]], [crystal(.045, .22), '#a26be0', 'gem', [s * .34 * w, y(1.38) + .1, .07], [.3, 0, s * -.35]], [crystal(.028, .13), '#c79cf0', 'gem', [s * .28 * w, y(1.38) + .11, .1], [.5, 0, s * .1]]])]; },
    face: { skin: '#c98f66', blush: '#c96a4c', lip: '#a05a48', iris: '#7a5530', hair: '#9b949f', jaw: .05, wide: 1.1, nose: 1.4, eye: EYE * .82, open: .5, old: .7, brow: ['#a59eaa', -.005, .025, .0, [.022, .038, .012]] },
    shades: Object.assign(['#9b949f', '#b5aeb8', '#857d8b', '#aaa3ae'], { lip: '#b9b2bd' }),
    hair: (c, { young, wide = young ? 1.04 : 1.08 } = {}) => [...(young ? [] : [cap(c[0], .16, -.05, wide)]), ...mane({ n: 13, rows: 2, len: .36, colors: c, thick: .08, wave: .03, from: .17, to: .83, out: 1.05, seed: 31, wide })],
    whiskers: (c, wide = 1.1) => { const gray = c; return [...beard({ colors: gray, len: .4, n: 11, rows: 2, thick: .075, seed: 9, wide }), ...tache(c.lip || c[1], -.2, 1.25),
        // three braids with gold rings
        ...[[0, .7], [-.17, .5], [.17, .5]].flatMap(([x, L]) => [...Array.from({ length: Math.round(L / .062) }, (_, i) => [lock([[x + (i % 2 ? .032 : -.032), -.38 - i * .062, .4 - i * .004], [x, -.42 - i * .062, .435 - i * .004], [x + (i % 2 ? -.034 : .034), -.47 - i * .062, .4 - i * .004]], [.018, .045, .018], { n: 14, m: 12, ridge: .15, k: 3 }), gray[i % 3], 'hair']), [gown([[-.022, .044], [0, .05], [.022, .044]], { squash: .9, n: 24, m: 4 }), '#c9a24a', 'metal', [x, -.4 - L, .4]], [lock([[x, -.41 - L, .4], [x, -.5 - L, .41]], [.035, .004], { n: 14, ridge: .2, k: 3 }), gray[1], 'hair']])]; },
    thing: () => { const moss = '#6f9a45'; return [...place([[gown([[-.02, .45], [.05, .475], [.11, .47]], { squash: 1, n: 50, m: 8 }), '#756e7e', 'stone'], ...Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU, h = [.27, .19, .23, .17, .21, .18, .24, .2][i]; return [rockGeo(.115, h / 1.6, .065, i), i % 2 ? '#8c8593' : '#7f7888', 'stone', [Math.sin(a) * .455, .1 + h * .4, Math.cos(a) * .455], [Math.cos(a) * -.1, a, 0]]; }), [crystal(.06, .27), '#a26be0', 'gem', [0, .06, .535], [.12, 0, 0]], ...two(s => [[crystal(.038, .18), '#c79cf0', 'gem', [s * .1, .06, .525], [.12, 0, s * -.25]]]), [rockGeo(.11, .035, .06, 2), moss, 'fur', [.32, .23, .33], [0, .8, 0]], [rockGeo(.09, .03, .05, 6), moss, 'fur', [-.44, .2, .12], [0, 1.4, 0]]], [0, .23, -.03], 1.04, [-.1, 0, 0])]; },
    prop: () => [...staff('#4d3a2c', .036), [rockGeo(.075, .055, .07, 4), '#7d7686', 'stone', [0, TOP, 0]]],
    glow: () => [[crystal(.08, .38), '#9a5fe0', 'gem', [0, TOP + .02, 0]], [crystal(.043, .21), '#c9a0f5', 'gem', [.062, TOP + .02, .03], [.1, 0, -.4]], [crystal(.038, .18), '#b482ec', 'gem', [-.057, TOP + .02, .03], [.1, 0, .42]]],
  },
  { // ---------- thorn ----------
    skin: '#b27a50', arm: .15, boots: ['#5b3a22', '#7ea04a', '#6b4a30'],
    cloth: { main: '#4c7a36', dark: '#142408', trim: '#b98a4a', second: '#6e4a28', deep: '#2f1d0e', hat: '#3f6d2d', brim: '#142408', leaves: LEAVES, brown: '#8a7a2c', sleeve: '#5a8a40', cuff: '#6e4a28' },
    body: (wind, c = WIZARDS[3].cloth) => { const q = c, f = folds(.12, 6, .9, 0, 5), L = q.leaves || [0, .16, -.2, .3, -.08].map(k => hue(q.main, k > 0 ? q.trim : q.dark, Math.abs(k) * 1.4)), R = dice(17), at = u => { const a = lerp(.13, .87, u) * TAU; return [Math.sin(a), Math.cos(a), a]; }, back = blow(wind);
    return [...body({ wind, main: q.main, dark: q.dark, hem: .16, f, kind: 'cloth', bands: [[0, .045, q.second], [.045, .055, q.trim]] }), ...belt('#5b3a22', '#b98a4a'),
      // a cloak of leaves, row over row, longer at the back
      ...Array.from({ length: 8 }, (_, r) => { const n = 17 - (r % 2), yy = lerp(.28, y(1.42), r / 7), rad = lerp(.56, .25, Math.pow(r / 7, 1.2)) * w; return Array.from({ length: n }, (_, i) => { const u = i / (n - 1), [s, c, a] = at(u), drop = -.1 * (1 - Math.abs(u - .5) * 2) * (1 - r / 7); return [leafGeo(.26 + R() * .07, .075 + R() * .02), hue(L[Math.floor(R() * 5)], q.brown || q.trim, R() * .3), 'leaf', [s * rad * 1.04, yy + drop + .1 + R() * .03, c * rad * .88 - .02 + back(yy)], [-.28 + R() * .2, a, (R() - .5) * .4]]; }); }).flat(),
      [lock([[-.17 * w, y(1.42), .16], [0, y(1.36), .25], [.17 * w, y(1.42), .16]], [.018, .02, .018], { n: 12, ridge: .1 }), '#7a5230', 'wood']]; },
    face: { skin: '#b27a50', blush: '#c4603f', lip: '#97523c', iris: '#6f8f2f', hair: '#5e3a20', jaw: .3, nose: 1.05, eye: EYE * .86, open: .7, old: .25, brow: ['#4a2c17', .0, .022, -.01, [.016, .028, .008]] },
    shades: ['#5e3a20', '#744a2a', '#4a2c17', '#6a4224'],
    hair: (c, { young } = {}) => [...mane({ n: 15, rows: 3, len: .55, colors: c, thick: .075, wave: .07, from: .15, to: .85, out: 1.05, seed: 41 }), ...(young ? [] : [[ball(.415, .33, .44, 40), c[0], 'hair', [0, .2, -.045]]])],
    whiskers: c => [...beard({ colors: c, len: .5, n: 11, rows: 3, thick: .065, wave: .05, seed: 12 }), ...tache(c[0], 0, 1.1)],
    thing: () => { const L = LEAVES, R = dice(17); return [[lock(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * TAU; return [Math.sin(a) * .44, .235 + .02 * Math.sin(a * 5) + .03 * -Math.cos(a), Math.cos(a) * .46 - .02]; }), [.026, .03, .024, .03, .026], { n: 12, m: 90, ridge: .14, k: 3 }), '#6b4a2c', 'wood'],
        ...Array.from({ length: 22 }, (_, i) => { const a = i / 22 * TAU + R() * .2; return [leafGeo(.14 + R() * .05, .045), L[Math.floor(R() * 5)], 'leaf', [Math.sin(a) * .45, .235 + .02 * Math.sin(i), Math.cos(a) * .47 - .02], [Math.PI - .5 - R() * .5, a, (R() - .5) * 1.6]]; }),
        // flowers, berries and a mushroom in the crown
        ...[[-.62, '#f7a8c9', .075], [.55, '#fdf6ec', .08], [1.25, '#f7a8c9', .07], [-1.35, '#fdf6ec', .07]].flatMap(([a, c, z]) => { const p = [Math.sin(a) * .47, .27, Math.cos(a) * .49 - .02]; return [...Array.from({ length: 6 }, (_, i) => { const b = i / 6 * TAU; return [ball(z * .55, z * .62, z * .16, 14), (x, yy, q) => hue(c, '#c2487c', .25 * sm(-.01, -z * .5, yy)), 'leaf', [p[0] + Math.cos(a) * Math.sin(b) * z * .72, p[1] + Math.cos(b) * z * .72, p[2] - Math.sin(a) * Math.sin(b) * z * .72], [0, a, 0]]; }), [ball(z * .34, z * .34, z * .28, 14), '#f0b52c', 'fur', [p[0] + Math.sin(a) * .012, p[1], p[2] + Math.cos(a) * .012]]]; }),
        ...[[-.05, .27], [.03, .3], [.06, .245]].map(([x, yy]) => [ball(.033, .033, .033, 16), '#c4161f', 'gem', [x, yy, .485]]),
        [lock([[-.3, .28, .33], [-.31, .36, .34]], [.035, .03], { n: 14 }), '#f1e4cf', 'skin', [0, 0, 0]], [grid((u, v) => { const a = u * TAU, b = v * Math.PI * .5; return [Math.sin(a) * Math.sin(b) * .1, Math.cos(b) * .075, Math.cos(a) * Math.sin(b) * .1]; }, 26, 14), '#c8281e', 'gem', [-.31, .36, .34]], ...[[0, .078, .02], [.055, .05, .045], [-.06, .045, .035], [.01, .042, .082], [-.03, .062, -.05]].map(p => [ball(.014, .01, .014, 10), '#fff4e2', 'skin', [p[0] - .31, p[1] + .355, p[2] + .34]]),
        ...two(s => [[lock([[s * .2, .4, -.04], [s * .36, .62, -.12], [s * .46, .82, -.12], [s * .6, 1.04, -.02]], [.05, .044, .034, .006], { n: 18, m: 40, ridge: .1, k: 3 }), (x, yy, z, u, v) => hue('#7d5c3c', '#d8bf98', sm(.4, 1, v)), 'wood'], [lock([[s * .35, .6, -.11], [s * .52, .67, -.02], [s * .64, .8, .07]], [.036, .028, .005], { n: 14, ridge: .1, k: 3 }), (x, yy, z, u, v) => hue('#7d5c3c', '#d8bf98', v), 'wood'], [lock([[s * .43, .76, -.12], [s * .34, .92, -.14], [s * .33, 1.06, -.09]], [.032, .024, .005], { n: 14, ridge: .1, k: 3 }), (x, yy, z, u, v) => hue('#7d5c3c', '#d8bf98', v), 'wood']])]; },
    prop: () => [...staff('#6b4a2c', .032), [lock([[0, TOP - .02, 0], [.1, TOP + .12, 0], [.06, TOP + .3, 0], [-.07, TOP + .33, 0], [-.055, TOP + .2, 0]], [.036, .032, .028, .02, .007], { n: 18, m: 36, ridge: .12, k: 3 }), '#6b4a2c', 'wood'], ...Array.from({ length: 7 }, (_, i) => [leafGeo(.16, .05), LEAVES[i % 5], 'leaf', [.08 * Math.sin(i * 2.1), TOP + .02 + i * .05, .045 * Math.cos(i * 2.1)], [-.8 + i * .2, i * 1.7, i]]), ...flower([.1, TOP + .06, .07], .3, '#f7a8c9', .07)],
    glow: () => [[ball(.065, .07, .065, 24), '#b8ec5a', 'glow', [.0, TOP + .17, 0]]],
  },
  { // ---------- storm ----------
    skin: '#dba27a', arm: .15, boots: ['#2c3350', '#d9a93a', '#4a4668'],
    cloth: { main: '#e0a51c', dark: '#5a3206', trim: '#f3d98a', second: '#33406e', deep: '#0d1128', hem: '#2f3a62', edge: '#9aa6d8', collar: '#46548a', sleeve: '#e0a51c', cuff: '#2f3a62' },
    body: (wind, c = WIZARDS[4].cloth) => { const q = c, f = folds(.15, 7, .9, 0, 3), cf = (a, v) => .1 * (1 - v * .6) * Math.sin(a * 11 + Math.sin(a * 3)) + .04 * Math.sin(a * 23), back = blow(wind);
    return [...body({ wind, main: q.main, dark: q.dark, hem: .2, f, bands: [[0, .05, q.hem || q.second], [.05, .06, q.trim]] }), ...belt('#2c3350', '#e0b050'),
      [boltGeo(.38, .02), '#f6f4ea', 'metal', [0, y(.5), .375 * w + back(y(.5))], [-.2, 0, -.1]],
      // a long cape that catches the wind
      [gown([[.1, .66 * w], [y(.4), .57 * w], [y(.8), .44 * w], [y(1.2), .36 * w], [y(1.4), .27 * w], [y(1.5), .16 * w]], { fold: cf, n: 170, m: 60, squash: .85, from: .17, to: .83, z: yy => -.05 - (.1 + wind * 1.3) * Math.pow(clamp(1 - yy / NECK), 2) }), (x, yy, z, u, v) => v > .96 ? q.edge || q.trim : hue(q.second, q.deep, .25 + .4 * (.5 - .5 * Math.sin(lerp(.17, .83, u) * TAU * 11))), 'velvet'],
      [lock([[-.24 * w, y(1.36), .1], [-.12 * w, y(1.33), .22], [0, y(1.3), .265], [.12 * w, y(1.33), .22], [.24 * w, y(1.36), .1]], [.055, .062, .05, .062, .055], { n: 20, ridge: .12, k: 3 }), q.collar || hue(q.second, '#ffffff', .12), 'cloth'], [ball(.04, .045, .025, 18), '#6fd0ff', 'gem', [0, y(1.3), .315]]]; },
    face: { skin: '#dba27a', blush: '#df7d5c', lip: '#b46a55', iris: '#4a7fb8', hair: '#eef1f7', jaw: .4, nose: 1.2, eye: EYE * .88, old: .55, open: 1, brow: ['#f2f4fa', .02, .06, .03, [.018, .034, .006]] },
    shades: Object.assign(['#eef1f7', '#ffffff', '#d3daea', '#e2e7f2', '#c3cce0'], { cap: '#dfe4ef', lip: '#f7f9fd' }),
    hair: (wh, { young, hatted, calm } = {}) => { const R = dice(23); return [...(young ? [] : [cap(wh.cap || wh[3], .13, -.12)]),
        // hair that stands on end
        ...Array.from({ length: 62 }, (_, i) => { const a = i * 2.39996, t = Math.sqrt((i + .5) / 62) * 1.95, front = Math.cos(a) > .4 && t > (young ? 1.12 : 1); if (front) return null; const low = t > 1.2, d = [Math.sin(t) * Math.sin(a), Math.cos(t), Math.sin(t) * Math.cos(a)], L = .3 + R() * .2, b = (R() - .5) * .22, base = [d[0] * .35, .1 + d[1] * .36, d[2] * .37 - .05], P1 = k => [base[0] + d[0] * L * k + b * k * k * d[2], base[1] + d[1] * L * k + (k * k) * .05, base[2] + d[2] * L * k - b * k * k * d[0]], tint = wh[Math.floor(R() * wh.length)]; return hatted && !low ? null : [lock([P1(0), P1(.35), P1(.7), P1(1)], [.06, .075, .045, .003], { n: 14, m: 20, ridge: .18, k: 3 }), tint, 'hair']; }).filter(Boolean),
        ...two(s => [[lock([[s * .36, .06, .12], [s * .43, -.08, .13], [s * .4, -.2, .16]], [.05, .06, .006], { ridge: .18, k: 3 }), wh[1], 'hair']]),
        ...(hatted || calm ? [] : [[-.52, .78, -.1, .5], [.56, .68, -.1, -.6], [.06, .98, -.2, .1]].map(([x, yy, z, t]) => [boltGeo(.25, .03), '#f7c534', 'spark', [x, yy, z], [0, 0, t]]))]; },
    whiskers: wh => [...two(s => [[lock([[s * .008, -.15, .46], [s * .11, -.185, .45], [s * .24, -.18, .38], [s * .34, -.09, .32], [s * .32, .0, .32], [s * .27, -.03, .33]], [.02, .042, .034, .024, .014, .003], { ridge: .2, k: 3, n: 16, m: 50 }), wh.lip || wh[1], 'hair']]),
        [lock([[0, -.27, .385], [0, -.38, .41], [.01, -.52, .4]], [.035, .055, .003], { ridge: .2, k: 3, n: 16 }), wh[0], 'hair']],
    worn: false, // the little storm cloud is only for the animals
    thing: () => [[LIFE.melt([[0, .5, 0, .24], [-.25, .45, .03, .18], [.26, .44, 0, .19], [-.1, .57, -.13, .19], [.13, .58, .08, .2], [-.13, .45, .18, .17], [.13, .42, .2, .16], [.02, .43, -.22, .17], [-.36, .41, -.04, .12], [.38, .4, .04, .12]].map(([x, yy, z, r], i) => [[r, r * .85, r], i % 3 ? '#8f9cc4' : '#a9b5d8', [x, yy, z]]), { h: .062, k: .05, shade: (c, x, yy, z, n) => c.lerp(new THREE.Color('#5d6893'), .75 * sm(.1, -.7, n.y)) }), null, 'cloud'], [boltGeo(.5, .04), '#f7c534', 'spark', [.05, .3, .3], [-.2, 0, -.12]], [boltGeo(.32, .03), '#f7c534', 'spark', [-.32, .3, .14], [0, .4, .3]], ...[[-.2, .24, .26], [.28, .22, .2], [-.38, .16, -.02], [.4, .14, -.06], [.17, .12, .34]].map(([x, yy, z]) => [ball(.026, .05, .026, 12), '#7ccbff', 'gem', [x, yy, z]])],
    prop: () => [...staff('#4b5270', .026), [gown([[0, .036], [.05, .06], [.08, .05]], { squash: 1, n: 40, m: 6 }), '#d9a93a', 'metal', [0, TOP - .02, 0]]],
    glow: () => [[boltGeo(.58, .04), '#f7c534', 'spark', [0, TOP + .3, 0], [0, .2, -.12]]],
  },
];
const inHeads = (rows, k = 1.05, up = .07) => place(rows, [0, up, 0], k);
// makeTile(k): the spell of fire (0), ice (1) or storm (4) as a token on a game board: ice a square, fire a circle, storm a star with every colour round it
const makeTile = k => {
  const { Shape, Path, ExtrudeGeometry, TorusGeometry, Vector3 } = THREE, slab = (h, depth, b = .03) => new ExtrudeGeometry(h, { depth, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 20 }), z = .16;
  const square = (C, w, r) => { const h = new C(); h.moveTo(-w + r, -w); h.lineTo(w - r, -w); h.quadraticCurveTo(w, -w, w, -w + r); h.lineTo(w, w - r); h.quadraticCurveTo(w, w, w - r, w); h.lineTo(-w + r, w); h.quadraticCurveTo(-w, w, -w, w - r); h.lineTo(-w, -w + r); h.quadraticCurveTo(-w, -w, -w + r, -w); return h; };
  const burst = (C, r, q, n = 9) => { const h = new C(); for (let j = 0; j <= n * 2; j++) { const a = j * Math.PI / n, l = j % 2 ? r * q : r; h[j ? 'lineTo' : 'moveTo'](Math.sin(a) * l, Math.cos(a) * l); } return h; }, ringed = (o, i) => { o.holes.push(i); return o; };
  const shade = (a, b, r) => (x, y) => hue(a, b, sm(.1, r, Math.hypot(x, y)));
  if (k === 1) return put([[slab(square(Shape, .86, .2), .06), shade('#4f94c4', '#1b4a7a', 1.1), 'wet'], [slab(ringed(square(Shape, .93, .24), square(Path, .77, .15)), .13, .04), '#8fc4e4', 'metal'],
    ...[0, 1, 2].flatMap(i => [0, 1].flatMap(j => { const a = i * Math.PI / 3 + j * Math.PI + Math.PI / 6; return [[crystal(.09, .66), '#e3f5fd', 'spark', [0, 0, z], [0, 0, a]], ...[1, -1].map(q => [crystal(.06, .28), '#b4dff2', 'spark', [-Math.sin(a) * .36, Math.cos(a) * .36, z], [0, 0, a + q * .85]])]; })), [ball(.09, .09, .07), '#f4fbff', 'spark', [0, 0, z + .03]],
    ...[1, -1].flatMap(sx => [1, -1].flatMap(sy => [[crystal(.07, .26), '#d5eefa', 'spark', [sx * .74, sy * .74, z], [.5, 0, Math.atan2(-sx, sy)]], [crystal(.045, .17), '#b4dff2', 'spark', [sx * .82, sy * .66, z], [.5, 0, Math.atan2(-sx, sy) - sx * sy * .7]]])),
    ...[0, 1, 2, 3].flatMap(j => { const a = j * Math.PI / 2; return [1, -1].map(q => [new THREE.CapsuleGeometry(.028, .12, 4, 10), '#1d5688', 'metal', [Math.cos(a) * .835 - Math.sin(a) * q * .048, Math.sin(a) * .835 + Math.cos(a) * q * .048, .19], [0, 0, a + q * .8]]); })]);
  if (k === 0) return put([[slab((h => (h.absarc(0, 0, .84, 0, TAU), h))(new Shape()), .06), shade('#d0641f', '#4a1512', .85), 'velvet'], [new TorusGeometry(.88, .1, 20, 72), '#a8683a', 'metal', [0, 0, .1]],
    ...Array.from({ length: 12 }, (_, j) => [ball(.045, .045, .04), '#e8b963', 'metal', [Math.sin(j * TAU / 12) * .88, Math.cos(j * TAU / 12) * .88, .19]]), ...flame([.02, -.68, z + .05], 3.15)]);
  const bow = ['#d23a4c', '#e08230', '#ecc53f', '#4fae5c', '#3a95d6', '#8b5fd0'];
  return put([[slab(burst(Shape, .92, .8), .06), shade('#6f78c9', '#23265e', .9), 'velvet'], [slab(ringed(burst(Shape, 1, .81), burst(Path, .84, .81)), .12, .03), '#7f86ad', 'metal'],
    ...Array.from({ length: 18 }, (_, j) => { const a = (j + .5) * Math.PI / 9, r = .815; return [ball(.092, .092, .06), bow[Math.floor(j / 3)], 'spark', [Math.sin(a) * r, Math.cos(a) * r, .17]]; }), [boltGeo(1.62, .16), '#f7c534', 'spark', [0, 0, z + .1], [0, .3, -.1]]]);
};
const makeThing = k => put(inHeads(WIZARDS[k].thing()));
const makeSpell = k => put(WIZARDS[k].glow());
const makeWizard = (k, wind = 0, hat = true) => LIFE.keep(`wizard ${k} ${wind} ${hat}`, () => workOut(k, wind, hat));
const faceOf = head;
function workOut(k, wind, hat) {
  const d = WIZARDS[k], g = new THREE.Group(), all = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), prop = new THREE.Group(), wide = d.wide || 1; all.scale.setScalar(FIT); g.add(all);
  body.add(put(d.body(wind))); head.position.set(0, HEAD, .02); head.scale.setScalar(HS); head.add(put([...faceOf(d.face), ...d.hair(d.shades), ...(d.whiskers ? d.whiskers(d.shades) : []), ...(d.worn === false || !hat ? [] : d.thing())]));
  const arms = [1, -1].map(s => { const a = new THREE.Group(); a.position.set(s * .235 * W * wide, y(1.35), 0); a.rotation.order = 'ZXY'; a.add(put(limb(s, d.cloth.sleeve, d.cloth.cuff, d.skin, s === 1 ? 1 : 0, d.arm))); return a; });
  const legs = [1, -1].map(s => { const l = new THREE.Group(); l.position.set(s * .13, .5, 0); l.add(put(leg(d.boots, s))); return l; });
  prop.add(put(d.prop()), put(d.glow())); prop.position.set(HAND[0], HAND[1] - .03, HAND[2] + .055); prop.rotation.order = 'XYZ'; arms[0].add(prop);
  all.add(body, head, ...arms, ...legs); g.userData = { k, body, head, arms, legs, prop, glow: prop.children[1] }; poseWizard(g, 'stand'); return g;
}
function poseWizard(g, name, t = 0) {
  const { head, arms: [l, r], legs, prop, body } = g.userData, step = v => legs.forEach((o, i) => { o.rotation.x = (i ? v : -v) * .42; }), s = Math.sin(t * TAU), set = (a, x, z) => { a.rotation.set(x, 0, z); }, up = HEAD + (g.userData.lift || 0); // lift: how much neck shows. The arcade's five have none
  const point = (x, y, z) => prop.quaternion.copy(l.quaternion).invert().multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y, z).normalize())); // which way the top of the staff leans: out, up, forward
  body.rotation.set(0, 0, 0); step(0); head.rotation.set(.03, 0, 0); head.position.y = up;
  // aim: the staff held out in front at 45 degrees, its tip toward the target. t: 0 drawn back and upright, 1 thrust forward
  prop.position.copy(g.userData.grip ||= prop.position.clone());
  if (name === 'aim') {
    // the arm goes out to the side as well as forward, so that the staff clears the hair and is seen from behind
    const Q = (y, x) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, 0, 'YXZ')), arm = Q(.35 + .4 * t, -.7 - .75 * t); l.rotation.setFromQuaternion(arm); prop.rotation.setFromQuaternion(arm.invert().multiply(Q(.1 + .05 * t, -.2 + .985 * t))); prop.position.add(new THREE.Vector3(0, .3 * t, 0).applyEuler(prop.rotation)); // the hand slides down the staff
    set(r, .15 + .4 * t, -.28 - .16 * t); head.rotation.x = .06 * t; return g; }
  if (name === 'cast') { set(l, -2.3, -.85); set(r, -1.1, -.55); head.rotation.x = -.1; }
  else if (name === 'cheer') { set(l, -2.6, -.75); set(r, -2.6, .75); head.rotation.x = -.14; }
  else if (name === 'walk') { set(l, -.55 + s * .08, .62); set(r, -.1 - s * .6, -.34); body.rotation.z = s * .04; head.rotation.z = s * .05; head.position.y = up + Math.abs(s) * .04; step(s); }
  // march: a walk with the staff carried forward, its tip leading. t as in walk
  else if (name === 'march') { set(l, -.74 + s * .07, 1.15); set(r, -.1 - s * .6, -.34); body.rotation.z = s * .035; head.rotation.z = s * .04; head.position.y = up + Math.abs(s) * .035; step(s); point(.62, .72 + s * .03, .66); return g; }
  else if (name === 'ready') { set(l, -.66, 1.05); set(r, -.12, -.36); point(.5, .8, .52); return g; }
  else { set(l, -.55, .62); set(r, -.12, -.36); }
  prop.rotation.set(-l.rotation.x + (name === 'cast' ? .35 : .06), 0, -l.rotation.z * (name === 'cast' ? 1.12 : .95));
  return g;
}
return { WIZARDS, makeWizard, poseWizard, makeThing, makeSpell, makeTile, parts: { head, headShape, cap, mane, beard, tache, limb, leg, staff, inHeads, HS, HEAD, NECK, HAND, FIT, W, TOP, y } };
})();
