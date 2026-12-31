// A child's own wizard, put together from the parts of the five arcade wizards. Needs wizards.js and curios.js (and so ../engine/lifelike.js).
// The parts themselves are drawn in wizards.js: change a robe, a hat or some hair there, and it changes here too.
//
// AVATAR.make(look)          a wizard that stands, walks and casts with WIZ.poseWizard, just like the five.
// AVATAR.dress(w, part)      changes one part of it: 'head', 'hat', 'body' or 'staff'. Quicker than making a new one.
// AVATAR.blink(w, shut)      closes or opens the eyes.
// A look is a plain list of numbers and ids, so it saves in a few letters:
//   { face, shape, skin, eyes, freckles, lashes, hair, tint, beard, robe, dye, trim, hat, staff, spell, curios }     curios: ids with commas between
// skin, tint (hair color) and eyes have the same numbers as in Wizard Math Maze, so the looks children have there carry over.
const AVATAR = (() => {
const { hue } = LIFE, { WIZARDS, parts: P } = WIZ;
const [FIRE, ICE, STONE, THORN, STORM] = [0, 1, 2, 3, 4];

// ---------- what there is to pick ----------
const RANKS = [['Apprentice', 0], ['Initiate', 100], ['Adept', 300], ['Scholar', 700], ['Conjurer', 1500], ['Sage', 3000], ['Oracle', 6000], ['Archmage', 11000], ['Grand Wizard', 20000]].map(([name, points]) => ({ name, points }));
// What effort opens comes in small steps, two or three things at a time: at every rank, and once on the way to the next one.
const STEPS = [0, 100, 200, 300, 500, 700, 1100, 1500, 2250, 3000, 4500, 6000, 8500, 11000, 15500, 20000];
const stepAt = points => STEPS.reduce((n, p, i) => points >= p ? i : n, 0), rankOf = points => RANKS.filter(r => points >= r.points).at(-1);
const SKINS = [['Porcelain', '#f3cdb4'], ['Sand', '#e6b78c'], ['Honey', '#c98f66'], ['Chestnut', '#96633f'], ['Umber', '#653f28']];
const TINTS = [['Midnight', '#2b2732'], ['Chestnut', '#6b4326'], ['Copper', '#b8480f'], ['Wheat', '#d9ac4e'], ['Silver', '#e2e6f0'], ['Dirty blond', '#a17c49']];
const TINT_ORDER = [0, 1, 5, 3, 2, 4]; // saved looks hold the number, so a new color goes last and is only shown in its place
const EYES = [['Hazel', '#7a4f2a'], ['Brown', '#4a2c18'], ['Green', '#4f8a45'], ['Blue', '#3f82bd'], ['Violet', '#7a55b5'], ['Amber', '#b07a24']];
// the five wizards' faces, with the years taken off. jaw: 0 round to 1 narrow
const FACES = [['Bright', FIRE, { jaw: .55, wide: 1, nose: .78, eye: 1.34 }, 0], ['Gentle', ICE, { jaw: .3, wide: .95, nose: .95, eye: 1.2 }, 1], ['Bold', STONE, { jaw: -.15, wide: 1.13, nose: 1.3, eye: 1.16 }, 4], ['Calm', THORN, { jaw: 1, wide: .93, nose: 1.08, eye: 1.24 }, 3], ['Merry', STORM, { jaw: .1, wide: 1.07, nose: .9, eye: 1.4, smile: 2.2 }, 5]];
// eye shapes. high and low: where the lids are (0 top, 1 bottom), almond: how much they close in to the corners, tilt: outer corner up. The last number of a face is the shape it comes with
const SHAPES = [['Round', null], ['Almond', { high: .285, low: .69, almond: .95, tilt: .1 }], ['Keen', { high: .345, low: .655, almond: 1, tilt: .26 }], ['Soft', { high: .3, low: .7, almond: .85, tilt: -.24 }], ['Sleepy', { high: .41, low: .7, almond: .55, tilt: -.04, corner: .54 }], ['Smiling', { high: .28, low: .595, almond: 1, tilt: 0, corner: .645 }]];
const HAIRS = [['Long waves', FIRE], ['Straight with bangs', ICE], ['Side part', STONE], ['Thick and wild', THORN], ['Lightning', STORM], ['Swept back', 'back'], ['Crew cut', 'crew'], ['Curls', 'curls']];
const BEARDS = [['None'], ['Mustache'], ['Curly mustache'], ['Bushy'], ['Long'], ['Braids']];
const ROBES = [['Caped dress', FIRE], ['Fur-trimmed robe', ICE], ['Stone shoulders', STONE], ['Leaf cloak', THORN], ['Storm cape', STORM]];
// step: when a part opens, a place in STEPS. Face, hair, hats and all five robes are open from the start. full and say: its name and what it does, for the end of a maze
const HATS = [{ id: 'none', name: 'No hat', step: 0 }, { id: 'witch', name: 'Witch’s hat', step: 0, k: FIRE }, { id: 'ice', name: 'Ice crown', step: 0, k: ICE }, { id: 'antler', name: 'Antler crown', step: 0, k: THORN }, { id: 'stone', name: 'Crystal crown', step: 0, k: STONE }, { id: 'cloud', name: 'Storm cloud', step: 0, k: STORM }];
const STAFFS = [{ id: 'oak', name: 'Oak staff', step: 0 }, { id: 'flame', name: 'Flame staff', step: 1, say: 'Spells fly in fire colors', k: FIRE }, { id: 'bud', name: 'Blossom staff', step: 5, say: 'Spells bloom pink and green', k: THORN }, { id: 'snow', name: 'Snowflake staff', step: 9, say: 'Spells sparkle like frost', k: ICE }, { id: 'crystal', name: 'Crystal staff', step: 12, say: 'Spells glow violet', k: STONE }, { id: 'bolt', name: 'Lightning staff', step: 15, say: 'Spells crackle gold and blue', k: STORM }];
// the five wizards' own colors, and eight more from Wizard Math Maze's robes
const DYES = [{ id: 'rose', name: 'Rose', step: 0, k: FIRE }, { id: 'sky', name: 'Sky', step: 0, k: ICE }, { id: 'earth', name: 'Earth', step: 0, k: STONE }, { id: 'leaf', name: 'Leaf', step: 0, k: THORN }, { id: 'sun', name: 'Sunshine', step: 0, k: STORM },
  { id: 'candle', name: 'Candle', step: 2, full: 'Candlelight orange', say: 'A new color for every robe', main: '#cc6f22', trim: '#ffd9a0', second: '#7a2f1c' }, { id: 'tide', name: 'Tide', step: 3, full: 'Tide blue-green', say: 'A new color for every robe', main: '#1f8a94', trim: '#a8f0e6', second: '#17486b' }, { id: 'moon', name: 'Moon', step: 5, full: 'Moonlight blue', say: 'A new color for every robe', main: '#3d3f86', trim: '#d8d8ff', second: '#7f86c4' },
  { id: 'blossom', name: 'Blossom', step: 6, full: 'Blossom pink', say: 'A new color for every robe', main: '#d9689a', trim: '#ffe3ee', second: '#8a3f86' }, { id: 'dawn', name: 'Dawn', step: 8, full: 'Dawn cream', say: 'A new color for every robe', main: '#efe3c8', trim: '#e0a63a', second: '#c9803a' }, { id: 'dragon', name: 'Dragon', step: 10, full: 'Dragon green', say: 'A new color for every robe', main: '#17694a', trim: '#ffd070', second: '#8f2a1f' },
  { id: 'night', name: 'Midnight', step: 12, full: 'Midnight blue', say: 'A new color for every robe', main: '#23233a', trim: '#8fe3ff', second: '#3d1f6b' }, { id: 'royal', name: 'Royal', step: 14, full: 'Royal purple', say: 'A new color for every robe', main: '#5a2390', trim: '#ffd960', second: '#a81f4e' }];
// robe trims: something finer at every rank. edge: what runs round the hem and the cuffs, knit: what is worked into the cloth
const TRIMS = [{ id: 'plain', name: 'Plain', step: 0 }, { id: 'silver', name: 'Silver edge', step: 2, full: 'Silver-edged robe', say: 'A shining hem for any robe', edge: 'silver' }, { id: 'gold', name: 'Golden edge', step: 4, full: 'Golden-edged robe', say: 'A hem of bright gold', edge: 'gold' }, { id: 'stars', name: 'Star knit', step: 6, full: 'Star-knit robe', say: 'Golden stars knitted all over', knit: 'stars' }, { id: 'pearl', name: 'Pearl edge', step: 7, full: 'Pearl-edged robe', say: 'A row of pearls on the hem', edge: 'pearl' }, { id: 'lattice', name: 'Golden knit', step: 9, full: 'Golden-knit robe', say: 'Gold thread woven all through', edge: 'gold', knit: 'lattice' }, { id: 'gems', name: 'Gemmed edge', step: 11, full: 'Gemmed robe', say: 'Jewels set along the hem', edge: 'gems' }, { id: 'sparkle', name: 'Sparkle robe', step: 13, full: 'Sparkle robe', say: 'It glitters as you walk', edge: 'silver', knit: 'sparkle' }, { id: 'crown', name: 'Crown jewels', step: 15, full: 'Crown jewels robe', say: 'Stars, gems and gold together', edge: 'gems', knit: 'both' }];
// how a spell looks when it is cast. The colors are the staff's
const SPELLS = [{ id: 'sparks', name: 'Staff sparks', step: 0 }, { id: 'stars', name: 'Shooting stars', step: 1, full: 'Shooting stars spell', say: 'Your spell flies as golden stars' }, { id: 'butterflies', name: 'Butterflies', step: 7, full: 'Butterfly spell', say: 'A cloud of butterflies takes flight' }, { id: 'fireworks', name: 'Fireworks', step: 13, full: 'Fireworks spell', say: 'Rockets burst over the maze' }];
const by = (list, id) => list.find(x => x.id === id) || list[0], at = (list, i) => list[i] || list[0];
const START = { face: 0, shape: 0, skin: 1, eyes: 2, freckles: true, lashes: false, hair: 3, tint: 1, beard: 0, robe: FIRE, dye: 'sky', trim: 'plain', hat: 'witch', staff: 'oak', spell: 'sparks', curios: '' };
// the five wizards as looks: a quick way to begin
const FIVE = [
  { face: 0, shape: 0, skin: 0, eyes: 2, freckles: true, lashes: true, hair: 0, tint: 2, beard: 0, robe: 0, dye: 'rose', hat: 'witch', staff: 'flame' },
  { face: 1, shape: 1, skin: 0, eyes: 3, freckles: false, lashes: false, hair: 1, tint: 4, beard: 4, robe: 1, dye: 'sky', hat: 'ice', staff: 'snow' },
  { face: 2, shape: 4, skin: 2, eyes: 0, freckles: false, lashes: false, hair: 2, tint: 4, beard: 5, robe: 2, dye: 'earth', hat: 'stone', staff: 'crystal' },
  { face: 3, shape: 3, skin: 2, eyes: 2, freckles: false, lashes: false, hair: 3, tint: 1, beard: 3, robe: 3, dye: 'leaf', hat: 'antler', staff: 'bud' },
  { face: 4, shape: 5, skin: 1, eyes: 3, freckles: false, lashes: false, hair: 4, tint: 4, beard: 2, robe: 4, dye: 'sun', hat: 'none', staff: 'bolt' }];

// ---------- colors ----------
const hex = c => '#' + c.getHexString(), mix = (a, b, t) => hex(hue(a, b, t));
// one hair color becomes the five shades that a head of hair needs
const lit = (c, k, warm = 0) => { const q = new THREE.Color(c).multiplyScalar(k); q.r = Math.min(1, q.r * (1 + warm)); q.g = Math.min(1, q.g); q.b = Math.min(1, q.b * (1 - warm)); return hex(q); };
const shades = c => [c, lit(c, .72), lit(c, 1.28), lit(c, .86), lit(c, 1.5, .06)];
const cloth = (dye, robe) => { const d = by(DYES, dye); if (d.k !== undefined) return WIZARDS[d.k].cloth; return { main: d.main, trim: d.trim, second: d.second, dark: mix(d.main, '#0b0616', .78), deep: mix(d.second, '#0b0616', .72), brim: mix(d.second, '#0b0616', .7), sleeve: d.main, cuff: d.trim }; };
const boots = (q, robe) => q === WIZARDS[robe].cloth ? WIZARDS[robe].boots : [mix(q.second, '#1d1218', .45), mix(q.trim, '#e8d6bd', .4), '#6b5548'];

// ---------- the parts ----------
const shapeOf = l => { const [, from, shape] = at(FACES, l.face); return P.headShape({ ...WIZARDS[from].face, old: 0, ...shape }); };
function face(l, shut) {
  const [, from, shape] = at(FACES, l.face), f = WIZARDS[from].face, skin = at(SKINS, l.skin)[1], c = at(TINTS, l.tint)[1], deep = l.skin > 2, b = f.brow;
  return P.head({ ...f, skin, blush: mix(skin, deep ? '#c2452f' : '#e25a48', deep ? .22 : .5), lip: mix(skin, deep ? '#8a2f35' : '#b8403f', .62), shade: mix(skin, '#5a2a20', .5), iris: at(EYES, l.eyes)[1],
    old: 0, lids: at(SHAPES, l.shape)[1], freckle: deep ? mix(skin, '#3a1408', .6) : null, smile: 1.15, open: 1, ...shape, ...(shut && { open: -4.5 }), lashes: !!l.lashes, freckles: l.freckles ? WIZARDS[FIRE].face.freckles : null,
    hair: c, brow: [mix(c, '#1a0f12', c > '#c' ? .22 : .15), ...b.slice(1, 4), b[4].map(r => r * (b[4][1] > .02 ? .72 : 1))] });
}
// ---------- hair ----------
// Hair lies on the real shape of the child's own head: S is that head, as a ball that knows its own dents and bumps.
// dir(turn, down): a direction by how far round from the nose (0 to 3.14, either side) and how far down from the top (0 to 1).
// skull(S)(across, over, off): a place on the head. across: from left (-) to right (+), over: from the brow (.15) over the top (.5) to the neck (1), off: how far out, 1 is the skin
const dir = (turn, down) => { const b = down * Math.PI; return [Math.sin(turn) * Math.sin(b), Math.cos(b), Math.cos(turn) * Math.sin(b)]; };
const skull = S => (across, over, off = 1.07) => { const p = over * Math.PI, c = Math.cos(across); return S(Math.sin(across), c * Math.sin(p), c * Math.cos(p)).map(v => v * off); };
const lerpy = (a, b, t) => a + (b - a) * t, sm = LIFE.sm;
// the hairline: how far down hair grows, by the turn from the nose: brow, temple, in front of the ear, over the ear, neck
const LINE = [[0, .295], [.5, .3], [.9, .385], [1.2, .45], [1.38, .55], [1.5, .55], [1.62, .435], [1.85, .46], [2.1, .6], [2.6, .7], [3.2, .725]];
const line = turn => { let a = Math.abs(turn) % (Math.PI * 2); if (a > Math.PI) a = Math.PI * 2 - a; const i = Math.max(1, LINE.findIndex(p => p[0] >= a)), [x0, y0] = LINE[i - 1], [x1, y1] = LINE[i]; return lerpy(y0, y1, sm(x0, x1, a)); };
// scalp(): hair close to the head, from the top down to the hairline
const scalp = (S, color, lift = () => .045) => { const g = LIFE.grid((u, v) => { const a = u * Math.PI * 2, d = dir(a, Math.max(.0001, v * line(a))), e = 1 + lift(d[1], v) * (1 - Math.pow(v, 10) * 1.25); return S(...d).map(q => q * e); }, 110, 40, { size: [4, 2] }); return typeof color === 'function' ? color(g) : [g, color, 'hair']; };
const strand = (pts, w, c, o = {}) => [LIFE.lock(pts, [w * (o.root ?? .45), w, w * 1.06, w * .8, .005], { n: 14, m: pts.length * 6, ridge: .15, k: 3, flat: .5, ...o }), c, 'hair'];
const FRONT = {
  // parted in the middle and drawn to the sides, so the forehead is free
  [FIRE]: (c, at) => [1, -1].flatMap(s => [0, 1, 2, 3, 4].map(i => { const g = .325 + i * .05; return strand([at(s * .02, g + .02, 1.03), at(s * .22, g - .012, 1.09), at(s * .55, g - .04, 1.1), at(s * .9, g - .06, 1.1), [s * (.43 + i * .004), .02, .2 - i * .05], [s * .46, -.2, .18 - i * .055], [s * (.45 + i * .01), -.42, .16 - i * .055]], .056, c[(i + (s > 0 ? 0 : 2)) % 4], { root: .2, m: 46 }); })),
  // straight bangs from the crown of the head, from temple to temple
  [ICE]: (c, at, S) => [0, 1].flatMap(r => Array.from({ length: 14 - r }, (_, i) => { const a = ((i + r * .5) / 13 - .5) * 2.5, q = (down, o) => S(...dir(a, down)).map(v => v * o); return strand([q(.05, 1.07 + r * .015), q(.16, 1.09 + r * .015), q(.25, 1.1 + r * .01), q(.32, 1.1), q(.365 + Math.abs(a) * .03 - (i % 3) * .004, 1.08)], .058, c[(i * 3 + r) % 4], { flat: .42 }); })),
  // from a parting on one side, over the forehead to the other side
  [STONE]: (c, at) => [...[0, 1, 2, 3, 4, 5, 6].map(i => { const g = .19 + i * .042; return strand([at(-.42, Math.min(.47, g + .13), 1.03), at(-.2, g + .055, 1.1), at(.12, g + .005, 1.115), at(.46, g - .025, 1.11), at(.82, g - .04, 1.1), [.42, .03 - i * .008, .2 - i * .04], [.425, -.13, .15 - i * .04]], .062, c[(i * 3) % 4], { root: .2, m: 46 }); }), ...[0, 1, 2, 3].map(i => { const g = .3 + i * .05; return strand([at(-.42, g + .03, 1.03), at(-.62, g - .01, 1.09), at(-.9, g - .05, 1.1), [-.42, .02, .2 - i * .05], [-.42, -.13, .17 - i * .05]], .058, c[(i + 1) % 4], { root: .2 }); })],
  // choppy, every lock its own way
  [THORN]: (c, at, S) => Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - .5) * 2.5, w = Math.sin(i * 5.3), lean = .2 + w * .13, q = (a, down, o) => S(...dir(a, down)).map(v => v * o); return strand([q(a * .8, .07, 1.07), q(a - lean * .2, .18, 1.12), q(a, .265, 1.15), q(a + lean * .6, .325, 1.14), q(a + lean, .365 + w * .022 + Math.abs(a) * .03, 1.09)], .06 + w * .008, c[(i * 3) % 4]); }),
};
const STYLES = {
  // no bangs: every lock starts at the hairline and goes over the top to the neck
  back: (c, S) => { const at = skull(S); return [scalp(S, c[3], () => .035), ...[0, 1].flatMap(r => Array.from({ length: 17 - r }, (_, i) => { const a = ((i + r * .5) / 16 - .5) * 2.62, d = dir(a, line(a) - .012 - r * .035), across = Math.asin(d[0]), over = Math.atan2(d[1], d[2]) / Math.PI, k = Math.cos(across), up = .075 * k, w = Math.sin(i * 3.7 + r) * .02, go = t => lerpy(over, 1.09 + (i % 3) * .012, t);
    return strand([at(across, over, 1.01), at(across * .98, go(.07), 1.07 + up * .6), at(across * .96 + w, go(.24), 1.1 + up), at(across * .94 + w, go(.45), 1.1 + up * .6), at(across * .9, go(.68), 1.11), at(across * .82, go(.87), 1.13), at(across * .74 + w, go(1), 1.17)], .058, c[(i * 3 + r) % 4], { m: 40, root: .5 }); }))]; },
  // cut close: longest on top, closest at the sides and the neck
  crew: (c, S, skin) => { let shell; const paint = g => { const n = g.attributes.position, col = new Float32Array(n.count * 3), H = new THREE.Color(c[0]), D = new THREE.Color(c[1]), K = new THREE.Color(skin); for (let i = 0; i < n.count; i++) { const y = n.getY(i), v = g.attributes.st.getY(i), fade = sm(.24, -.16, y), q = H.clone().lerp(D, .3 * sm(.4, 0, y)).lerp(K, Math.min(.8, fade * .55 + sm(.94, 1, v) * .3)); col.set([q.r, q.g, q.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(col, 3)); shell = g; return [g, null, 'fur']; };
    const row = scalp(S, paint, y => .022 + .075 * sm(.35, .85, y) - .035 * sm(.9, 1, y)); return [row, [LIFE.fuzz(shell, 3000, { len: .034, r: .012, lean: [0, .4, .3], up: 1.4, where: (x, y) => y > -.02 }), null, 'hair'], [LIFE.fuzz(shell, 1500, { len: .06, r: .015, lean: [.1, .3, .7], up: 1.7, seed: 9, where: (x, y) => y > .32 }), null, 'hair'], ...clumps(c, S)]; },
  // round curls all over
  curls: (c, S) => { const out = [scalp(S, c[1], () => .07)]; for (let i = 0; i < 190; i++) { const t = (i + .5) / 190, y = 1 - 1.7 * t, a = i * 2.39996, down = Math.acos(y) / Math.PI; if (down > line(a) + (Math.abs(Math.sin(a)) > .8 ? .0 : .015)) continue; const s = .08 + .02 * Math.sin(i * 7.7), e = 1.13 + .06 * Math.sin(i * 3.1); out.push([curl(s), c[(i * 5) % 4], 'hair', S(...dir(a, down)).map(v => v * e), [y * 2 + i, a, i * 1.3]]); } return out; },
};
// short tufts that lie over one another, brushed forward and up at the brow, shorter down the sides until the fade
const clumps = (c, S) => { const out = []; for (let i = 0; i < 380; i++) { const y = 1 - .86 * (i + .5) / 380, a = i * 2.39996 + Math.sin(i * 4.1) * .16, down = Math.acos(y) / Math.PI, edge = line(a); if (down > edge - .014) continue;
  const w = Math.sin(i * 12.9) * .5 + .5, side = sm(.84, .3, y), long = lerpy(.086, .036, side) * (.8 + w * .45), brow = Math.cos(a) > .3 ? sm(.17, .02, edge - down) : 0, d = dir(a, down), root = S(...d).map(v => v * (1.045 + .02 * (1 - side))), out3 = d, f = [d[0] * .25 + Math.sin(i * 7.3) * .4, side ? -.75 * side : 0, .9 - side * .35], dot = f[0] * d[0] + f[1] * d[1] + f[2] * d[2], along = f.map((v, k) => v - dot * d[k]), len = Math.hypot(...along) || 1, go = (u, h) => root.map((v, k) => v + along[k] / len * long * u + out3[k] * h);
  out.push([LIFE.lock([go(-.35, -.012), go(.2, .016 - side * .008 + brow * .012), go(.75, .021 - side * .014 + brow * .034), go(1.15, .004 - side * .004 + brow * .05)], [.024, .033, .027, .004].map(v => v * lerpy(1, .62, side) * (.5 + .5 * sm(.14, .38, y)) * (.85 + w * .3)), { n: 8, m: 8, flat: .5, ridge: .16, k: 3 }), c[side > .7 ? (i % 2 ? 0 : 1) : (i * 5 + (w > .8 ? 2 : 0)) % 4], 'hair']); } return out; };
const curl = s => LIFE.lock(Array.from({ length: 11 }, (_, i) => { const a = i / 10 * Math.PI * 3.3, r = s * (1 - i * .055); return [Math.cos(a) * r, (i / 10 - .5) * s * 1.5, Math.sin(a) * r]; }), [s * .3, s * .46, s * .5, s * .46, s * .3], { n: 9, m: 26 });
// press(): a hat or a crown holds the hair down. Above its band the hair lies close to the head, and below it comes out again
const BAND = { ice: [.2, .1], stone: [.195, .1], antler: [.2, .06], witch: [.24, .13] }; // how high the band is at the ears, and how much higher at the brow
// a crown is open at the top, so the spikes of lightning hair (free) come up through it. Only their roots, where the band sits, are held in
function press(rows, hat, S, free) {
  const B = BAND[hat]; if (!B) return rows; const M = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), p = new THREE.Vector3(), seen = new Map();
  return rows.map(row => { if (free && free(row)) return row; const [g0, color, kind, at = [0, 0, 0], turn = [0, 0, 0], s = 1] = row, g = LIFE.smooth(g0).clone(); g.userData = g0.userData; M.compose(new THREE.Vector3(...at), Q.setFromEuler(E.set(...turn)), new THREE.Vector3(s, s, s)); const P = g.attributes.position; g.applyMatrix4(M); let moved = false;
    for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); const band = B[0] + B[1] * p.z, v = p.y - band; if (v < -.17) continue; const n = Math.hypot(p.x / .4, p.y / .5, p.z / .43), q = S(p.x / .4 / n, p.y / .5 / n, p.z / .43 / n), e = Math.hypot(p.x, p.y, p.z) / Math.hypot(...q), room = p.z > .1 ? .055 : .08; if (e <= 1) continue; const f = 1 + room * (1 - Math.exp(-(e - 1) / room)), t = Math.min(1, Math.max(0, (v + .17) / .15)), k = t * t * (3 - 2 * t); p.multiplyScalar(1 + (f / e - 1) * k); P.setXYZ(i, p.x, p.y, p.z); moved = true; }
    if (moved) { const I = g.index; if (I) { const old = g.attributes.normal; g.computeVertexNormals(); const N = g.attributes.normal, sum = new Map(), key = i => Math.round(P.getX(i) * 4e3) + ',' + Math.round(P.getY(i) * 4e3) + ',' + Math.round(P.getZ(i) * 4e3); for (let i = 0; i < P.count; i++) { const q = sum.get(key(i)) || sum.set(key(i), [0, 0, 0]).get(key(i)); q[0] += N.getX(i); q[1] += N.getY(i); q[2] += N.getZ(i); } for (let i = 0; i < P.count; i++) { const q = sum.get(key(i)), l = Math.hypot(...q) || 1; N.setXYZ(i, q[0] / l, q[1] / l, q[2] / l); } } }
    return [g, color, kind]; });
}
// a spike that starts above the band of the crown
const spike = ([g, , kind, at]) => { if (kind === 'spark') return true; if (kind !== 'hair' || at) return false; const P = g.attributes.position, n = Math.max(1, Math.round(P.count * .06)); let y = 0, top = -9; for (let i = 0; i < n; i++) y += P.getY(i) / n; for (let i = 0; i < P.count; i++) top = Math.max(top, P.getY(i)); g.computeBoundingBox(); return y > .27 && top > .5 && g.boundingBox.min.y > .1; };
const hair = l => { const k = at(HAIRS, l.hair)[1], c = shades(at(TINTS, l.tint)[1]), S = shapeOf(l), skin = at(SKINS, l.skin)[1], crown = k === STORM && ['ice', 'stone', 'antler'].includes(l.hat), hatted = l.hat !== 'none' && l.hat !== 'cloud' && !crown;
  return press(STYLES[k] ? STYLES[k](c, S, skin) : [scalp(S, c[3]), ...WIZARDS[k].hair(c, { young: true, hatted, calm: l.hat !== 'none' }), ...(FRONT[k] ? FRONT[k](c, skull(S), S) : [])], l.hat, S, crown && spike); };
const beard = l => { const c = shades(at(TINTS, l.tint)[1]); return [() => [], () => P.tache(c[0], 0, 1.05), () => WIZARDS[STORM].whiskers(c), () => WIZARDS[THORN].whiskers(c), () => WIZARDS[ICE].whiskers(c), () => WIZARDS[STONE].whiskers(c, 1.04)][l.beard || 0](); };
const hat = l => { const h = by(HATS, l.hat); return h.k === undefined ? [] : h.k === STORM ? LIFE.place(WIZARDS[STORM].thing(), [0, l.hair === STORM ? .74 : .46, -.05], .8) : WIZARDS[h.k].thing(cloth(l.dye)); };
function staff(l) {
  const s = by(STAFFS, l.staff); if (s.k !== undefined) return [WIZARDS[s.k].prop(), WIZARDS[s.k].glow()];
  return [[...P.staff('#6b4526', .03), [LIFE.lock([[0, P.TOP - .03, 0], [.075, P.TOP + .06, 0], [.06, P.TOP + .19, 0], [-.05, P.TOP + .21, 0], [-.07, P.TOP + .1, 0], [-.01, P.TOP + .07, 0]], [.034, .034, .03, .026, .02, .008], { n: 16, m: 40, ridge: .12, k: 3 }), '#6b4526', 'wood']], [[LIFE.ball(.034, .034, .034, 18), '#ffe9a8', 'glow', [-.005, P.TOP + .125, 0]]]];
}

// ---------- robe trims ----------
const METAL = { gold: '#e8b23c', silver: '#d5dcea' };
// the cloth of the robe is one surface, round and down: ring() is a line round it at a height, on() a place on it and which way it faces
function clothOf(g) { const P = g.attributes.position, N = g.attributes.normal, st = g.attributes.st; let nu = 1; while (st.getY(nu) === st.getY(0)) nu++; const rows = P.count / nu, n = nu - 1, V = (a, i, j) => new THREE.Vector3(a.getX(j * nu + i), a.getY(j * nu + i), a.getZ(j * nu + i));
  const on = (u, v) => { const x = ((u % 1) + 1) % 1 * n, y = Math.min(rows - 1.001, Math.max(0, v * (rows - 1))), i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, mixed = q => V(q, i, j).lerp(V(q, i + 1, j), a).lerp(V(q, i, j + 1).lerp(V(q, i + 1, j + 1), a), b); return { p: mixed(P), n: mixed(N).normalize().multiplyScalar(out) }; }; let out = 1; { const { p, n } = on(.25, .8); if (n.x * p.x + n.z * p.z < 0) out = -1; }
  const at = height => { let a = 0, b = 1; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; on(.25, m).p.y > height ? a = m : b = m; } return b; }; return { on, at }; }
const FRONTZ = new THREE.Vector3(0, 0, 1), facing = (n, roll = 0) => { const q = new THREE.Quaternion().setFromUnitVectors(FRONTZ, n).multiply(new THREE.Quaternion().setFromAxisAngle(FRONTZ, roll)), e = new THREE.Euler().setFromQuaternion(q); return [e.x, e.y, e.z]; }, off = ({ p, n }, d) => [p.x + n.x * d, p.y + n.y * d, p.z + n.z * d];
const star = r => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, k = i % 2 ? r * .45 : r; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * k, Math.cos(a) * k); } return new THREE.ExtrudeGeometry(s, { depth: r * .16, bevelEnabled: true, bevelSize: r * .08, bevelThickness: r * .14, bevelSegments: 1 }); };
// a twisted cord round the robe
const cord = (C, v, r, color, turns = 64) => [LIFE.grid((u, w) => { const { p, n } = C.on(u, v), a = w * Math.PI * 2, k = r * (1 + .2 * Math.sin(u * Math.PI * 2 * turns + a)); return [p.x + n.x * Math.cos(a) * k, p.y + Math.sin(a) * k, p.z + n.z * Math.cos(a) * k]; }, 260, 12, { size: [8, 1] }), color, 'metal'];
const JEWELS = ['#d3203f', '#2673d8', '#1fa060', '#8a45d6'];
// trimRows(): { still, twinkle: three lists that take turns to shine }
function trimRows(g, l) {
  const T = by(TRIMS, l.trim), out = [], twinkle = []; if (!T.edge && !T.knit) return { still: out, twinkle }; const C = clothOf(g), fur = l.robe === ICE, hem = fur ? C.at(.165) : 1, top = C.at(.66), q = cloth(l.dye);
  if (T.edge) { const m = METAL[T.edge] || METAL.gold;
    if (T.edge !== 'pearl') { out.push(cord(C, hem, .021, m)); const up = C.at(fur ? .245 : C.on(.25, 1).p.y + .1); out.push(cord(C, up, .011, m, 90)); }
    if (T.edge === 'pearl') { const row = (v, n, r) => { for (let i = 0; i < n; i++) out.push([LIFE.ball(r, r, r, 16), i % 6 ? '#fbf3ea' : '#ffd9e4', 'wet', off(C.on(i / n, v), r * .55)]); }; row(hem, 44, .029); row(C.at(fur ? .255 : C.on(.25, 1).p.y + .105), 36, .016); }
    if (T.edge === 'gems') { const v = C.at((fur ? .205 : C.on(.25, 1).p.y + .052)); for (let i = 0; i < 18; i++) { const o = C.on((i + .5) / 18, v), big = i % 2 === 0; out.push([LIFE.ball(big ? .034 : .02, big ? .034 : .02, .012, 16), METAL.gold, 'metal', off(o, .006), facing(o.n)], [new THREE.OctahedronGeometry(big ? .03 : .017), JEWELS[i / 2 % 4 | 0], 'gem', off(o, .016), facing(o.n), [1, 1, .7]]); } } }
  if (T.knit === 'stars' || T.knit === 'both') { const m = T.knit === 'both' ? METAL.gold : by(DYES, l.dye).k === undefined ? q.trim : '#ffe08a', a = star(.034), b = star(.022); for (let j = 0; j < 5; j++) for (let i = 0; i < 11; i++) { const v = LIFE.lerp(top, C.at((fur ? .3 : C.on(.25, 1).p.y + .17)), j / 4), o = C.on((i + (j % 2) * .5 + .25) / 11, v); out.push([(i + j) % 3 ? b : a, m, 'metal', off(o, .002), facing(o.n, i)]); } }
  if (T.knit === 'lattice') { const end = C.at((fur ? .245 : C.on(.25, 1).p.y + .1)), N = 11; for (const s of [1, -1]) for (let i = 0; i < N; i++) out.push([LIFE.lock(Array.from({ length: 9 }, (_, j) => off(C.on(i / N + s * j / 8 * 2 / N, LIFE.lerp(top, end, j / 8)), .006)), [.0055, .0055], { n: 6, m: 26 }), METAL.gold, 'metal']); for (let j = 0; j < 5; j++) for (let i = 0; i < N; i++) { const o = C.on(i / N + (j % 2) / N * 0 + (j * .5 % 1) / N, LIFE.lerp(top, end, j / 4)); out.push([LIFE.ball(.0125, .0125, .008, 10), '#fff0c0', 'metal', off(o, .01), facing(o.n)]); } }
  if (T.knit === 'sparkle' || T.knit === 'both') { const big = new THREE.OctahedronGeometry(.016), small = new THREE.OctahedronGeometry(.0095), n = T.knit === 'both' ? 60 : 130; for (let k = 0; k < 3; k++) twinkle.push([]); for (let i = 0; i < n; i++) { const o = C.on(i * .61803, LIFE.lerp(top * .55, .97, ((i * .7548) % 1) ** .7)); twinkle[i % 3].push([i % 4 ? small : big, i % 5 ? '#fffdf0' : '#bfe6ff', 'glow', off(o, .008), facing(o.n, i), [.62, 1.25, .5]]); } }
  return { still: out, twinkle };
}

// ---------- putting it together ----------
const empty = g => { for (const m of [...g.children]) { m.geometry?.dispose(); g.remove(m); } };
// a short neck: from under the collar into the head, a little wider at both ends
const LIFT = .15, neck = skin => [[LIFE.lock([[0, P.NECK - .16, -.03], [0, P.NECK - .02, -.015], [0, P.NECK + .1, 0], [0, P.NECK + .26, .02]], [.19, .135, .128, .17], { n: 22, m: 14 }), (x, y) => LIFE.hue(skin, '#5a2a1a', .28 * LIFE.sm(P.NECK + .02, P.NECK + .2, y)), 'skin']];
const MAKE = {
  head(w) { const { bare } = w.userData, l = w.userData.look; empty(bare); const open = LIFE.put(face(l)), shut = LIFE.put(face(l, true)); shut.visible = false; bare.add(open, shut, LIFE.put([...hair(l), ...beard(l)])); w.userData.eyes = [open, shut]; },
  hat(w) { const { worn, look } = w.userData; empty(worn); const rows = hat(look); if (rows.length) worn.add(LIFE.put(P.inHeads(rows, look.hat === 'witch' ? 1.03 : 1, look.hat === 'witch' ? .015 : 0))); },
  body(w) { const { body, arms, legs, sleeves, look } = w.userData, d = WIZARDS[look.robe] || WIZARDS[0], q = cloth(look.dye), wide = d.wide || 1, skin = at(SKINS, look.skin)[1]; empty(body); const T = by(TRIMS, look.trim), m = T.edge && (T.edge === 'pearl' ? '#fbf3ea' : METAL[T.edge] || METAL.gold), rows = d.body(0, m ? { ...q, trim: m } : q), extra = trimRows(rows[0][0], look); body.add(LIFE.put([...rows, ...extra.still, ...neck(skin)])); w.userData.twinkle = extra.twinkle.map(l => { const o = LIFE.put(l); body.add(o); return o; });
    [1, -1].forEach((s, i) => { arms[i].position.set(s * .235 * P.W * wide, P.y(1.35), 0); empty(sleeves[i]); sleeves[i].add(LIFE.put(P.limb(s, q.sleeve, m || q.cuff, skin, i ? 0 : 1, d.arm))); empty(legs[i]); legs[i].add(LIFE.put(P.leg(boots(q, look.robe), s))); }); },
  curios(w) { const { charms, near, look } = w.userData, wide = at(FACES, look.face)[2].wide, girth = WIZARDS[look.robe].wide || 1, all = []; for (const g of [charms, near]) for (const o of [...g.children]) { o.traverse(m => m.geometry?.dispose()); g.remove(o); }
    for (const id of (look.curios || '').split(',')) { const c = CURIOS.list.find(x => x.id === id); if (!c || (id === 'circlet' && !['none', 'cloud'].includes(look.hat))) continue; const o = CURIOS.make(id, { wide: c.on === 'head' ? wide : girth, robe: look.robe }); (c.on === 'head' ? charms : near).add(o); if (o.userData.tick) all.push(o.userData.tick); } w.userData.alive = all; },
  staff(w) { const { prop, look } = w.userData; empty(prop); const [stick, glow] = staff(look); prop.add(LIFE.put(stick), LIFE.put(glow)); w.userData.glow = prop.children[1]; },
};
// only: just these parts, for a small picture of a robe or a face
function make(look, only = Object.keys(MAKE)) {
  const G = () => new THREE.Group(), g = G(), all = G(), body = G(), head = G(), bare = G(), worn = G(), charms = G(), near = G(), prop = G(); all.scale.setScalar(P.FIT); g.add(all); head.scale.setScalar(P.HS); head.position.set(0, P.HEAD + LIFT, .02); head.add(bare, worn, charms);
  const sleeves = [G(), G()], arms = sleeves.map(s => { const a = G(); a.rotation.order = 'ZXY'; a.add(s); return a; }), legs = [1, -1].map(s => { const l = G(); l.position.set(s * .13, .5, 0); return l; });
  prop.position.set(P.HAND[0], P.HAND[1] - .03, P.HAND[2] + .055); arms[0].add(prop); all.add(body, head, near, ...arms, ...legs);
  g.userData = { lift: LIFT, look: { ...START, ...look }, body, head, bare, worn, charms, near, arms, sleeves, legs, prop }; for (const f of only) MAKE[f](g); return WIZ.poseWizard(g, 'stand');
}
const dress = (w, part) => MAKE[part](w), blink = (w, shut) => { const [a, b] = w.userData.eyes; a.visible = !shut; b.visible = !!shut; };
// which parts to make again when one choice changes
const TOUCHES = { shape: ['head'], face: ['head', 'curios'], eyes: ['head'], freckles: ['head'], lashes: ['head'], tint: ['head'], beard: ['head'], hair: ['head', 'hat'], skin: ['head', 'body'], robe: ['body', 'curios'], dye: ['body', 'hat'], trim: ['body'], hat: ['hat', 'head', 'curios'], staff: ['staff'], curios: ['curios'] };
const rankAt = points => RANKS.reduce((r, x, i) => points >= x.points ? i : r, 0);
// alone('hat', 'staff' or 'trim', look): a hat or a staff on its own, for a small picture
const hem = l => { const T = by(TRIMS, l.trim), q = cloth(l.dye), m = T.edge && (METAL[T.edge] || (T.edge === 'gems' ? METAL.gold : '#fbf3ea')), rows = WIZARDS[l.robe].body(0, m ? { ...q, trim: m } : q), x = trimRows(rows[0][0], l); return [...rows.slice(0, l.robe === ICE ? 3 : l.robe === STORM ? 1 : 1), ...x.still, ...x.twinkle.flat()]; };
const alone = (kind, look) => { const l = { ...START, ...look }, g = new THREE.Group(); g.add(LIFE.put(kind === 'hat' ? hat(l) : kind === 'staff' ? staff(l).flat() : hem(l))); return g; };
return { alone, STEPS, stepAt, rankOf, RANKS, SHAPES, SKINS, TINTS, TINT_ORDER, EYES, FACES, HAIRS, BEARDS, ROBES, HATS, STAFFS, DYES, TRIMS, SPELLS, CURIOS: CURIOS.list, SHELVES: CURIOS.SHELVES, START, FIVE, TOUCHES, cloth, make, dress, blink, rankAt };
})();
