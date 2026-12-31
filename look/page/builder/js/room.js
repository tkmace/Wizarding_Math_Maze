// The room the wizard stands in: a round stone floor, a tall window with the moon in it, two candles.
const ROOM = (() => {
const { put, lock, ball, gown, sm, hue, TAU } = LIFE;
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
let q = 5; const R = () => (q = (q * 16807) % 2147483647) / 2147483647;
// a wall of uneven blocks, lit from the upper left
const wall = (x, w, h, rows, base, tall = h / rows) => { x.fillStyle = '#100d2c'; x.fillRect(0, 0, w, h);
  for (let r = 0; r < rows; r++) for (let a = -R() * tall * 2; a < w;) { const b = tall * (1.5 + R() * 1.3), l = base[2] + (R() - .5) * 6, y = r * tall, g = x.createLinearGradient(a, y, a + b * .3, y + tall); g.addColorStop(0, `hsl(${base[0] + R() * 10} ${base[1]}% ${l + 5}%)`); g.addColorStop(1, `hsl(${base[0]} ${base[1]}% ${l - 4}%)`); x.fillStyle = g; x.beginPath(); x.roundRect(a + 3, y + 3, b - 6, tall - 6, 9); x.fill();
    x.strokeStyle = 'rgb(255 255 255/.07)'; x.lineWidth = 3; x.beginPath(); x.moveTo(a + 8, y + tall - 10); x.lineTo(a + 8, y + 9); x.lineTo(a + b - 12, y + 9); x.stroke(); for (let i = 0; i < 24; i++) { x.fillStyle = R() < .5 ? 'rgb(0 0 0/.10)' : 'rgb(255 255 255/.05)'; x.beginPath(); x.arc(a + 8 + R() * (b - 16), y + 8 + R() * (tall - 16), 1 + R() * 5, 0, 7); x.fill(); } a += b; } };
const W = 1.55, UP = 2.7; // the window: half as wide, and how high its arch begins
const arch = (C, w, up, low = .55) => { const s = new C(); s.moveTo(-w, low); s.lineTo(-w, up); s.absarc(0, up, w, Math.PI, 0, true); s.lineTo(w, low); s.closePath(); return s; };
function build(scene) {
  const g = new THREE.Group(), flames = [];
  // sky, moon and stars
  const sky = paint(512, 768, (x, w, h) => { const b = x.createLinearGradient(0, 0, 0, h); [[0, '#141046'], [.5, '#3a2f8f'], [.82, '#8a5fb8'], [1, '#e39ab0']].forEach(c => b.addColorStop(...c)); x.fillStyle = b; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 150; i++) { x.globalAlpha = .3 + R() * .7; x.fillStyle = '#fff'; x.beginPath(); x.arc(R() * w, Math.pow(R(), 1.4) * h * .85, .6 + R() * R() * 2.4, 0, 7); x.fill(); } x.globalAlpha = 1;
    const m = [370, 210], hl = x.createRadialGradient(...m, 20, ...m, 190); hl.addColorStop(0, 'rgb(255 244 214/.75)'); hl.addColorStop(1, 'rgb(255 244 214/0)'); x.fillStyle = hl; x.fillRect(0, 0, w, h); x.fillStyle = '#fff6dc'; x.beginPath(); x.arc(...m, 52, 0, 7); x.fill(); x.fillStyle = 'rgb(214 190 160/.35)'; [[352, 196, 13], [392, 224, 9], [366, 238, 7], [388, 184, 6]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); });
    [[.86, '#3b2a72', 60], [.93, '#241a52', 90]].forEach(([y, c, s]) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 8) x.lineTo(i, h * y - Math.abs(Math.sin(i / s) * 26 + Math.sin(i / 23) * 8)); x.lineTo(w, h); x.fill(); }); });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 4.6), new THREE.MeshBasicMaterial({ map: sky, fog: false })); plane.position.set(0, 2.35, -3.1); g.add(plane);
  // the wall, with the window cut out of it
  const shape = new THREE.Shape([[-9, -1], [9, -1], [9, 8], [-9, 8]].map(p => new THREE.Vector2(...p))); shape.holes.push(arch(THREE.Path, W, UP)); const wg = new THREE.ShapeGeometry(shape, 30), uv = wg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4.5, uv.getY(i) / 4.5);
  const bricks = paint(1024, 1024, (x, w, h) => wall(x, w, h, 10, [248, 30, 26])); bricks.wrapS = bricks.wrapT = THREE.RepeatWrapping; const back = new THREE.Mesh(wg, new THREE.MeshLambertMaterial({ map: bricks })); back.position.z = -2.7; back.receiveShadow = true; g.add(back);
  // stones round the window, and its bars
  const rows = [], stone = (x, y, a, w, h, i) => { const s = new THREE.Shape(), r = .05; s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); rows.push([new THREE.ExtrudeGeometry(s, { depth: .3, bevelSize: .025, bevelThickness: .03, bevelSegments: 2, curveSegments: 3 }), hue('#8a83b0', '#5f5890', (i * 37 % 10) / 10), 'stone', [x, y, -2.72], [0, 0, a]]); };
  for (let i = 0; i < 6; i++) for (const s of [1, -1]) stone(s * (W + .15), .75 + i * .372, 0, .2 - (i % 2) * .03, .17, i + s); for (let i = 0; i < 11; i++) { const a = i / 10 * Math.PI; stone(Math.cos(a) * (W + .15), UP + .1 + Math.sin(a) * (W + .15), a - Math.PI / 2, .235, .19, i * 3); } for (let i = 0; i < 5; i++) stone((i - 2) * .74, .5, 0, .36, .13, i * 7);
  for (const x of [-.52, .52]) rows.push([new THREE.CylinderGeometry(.022, .022, 3.4, 8), '#1a1638', 'metal', [x, 2.25, -2.85]]); for (const y of [1.45, 2.4, 3.3]) rows.push([new THREE.CylinderGeometry(.018, .018, 3.2, 8), '#1a1638', 'metal', [0, y, -2.85], [0, 0, Math.PI / 2]]);
  // the floor: a wide dark one, and a round step to stand on
  const flags = paint(1024, 1024, (x, w, h) => wall(x, w, h, 9, [250, 26, 24])), under = new THREE.Mesh(new THREE.CircleGeometry(9, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: flags })); flags.wrapS = flags.wrapT = THREE.RepeatWrapping; flags.repeat.set(3.4, 3.4); under.position.y = -.24; under.receiveShadow = true; g.add(under);
  rows.push([new THREE.CylinderGeometry(1.62, 1.7, .24, 72), '#7b74a6', 'stone', [0, -.12, 0]], [new THREE.TorusGeometry(1.62, .03, 10, 90), '#d9a13a', 'metal', [0, -.005, 0], [Math.PI / 2, 0, 0]]);
  // candles on tall iron stands
  for (const [x, z, h] of [[-2.25, -1.3, 1.5], [2.25, -1.3, 1.5]]) { rows.push([lock([[0, -.24, 0], [.012, h * .4, 0], [0, h, 0]], [.035, .028, .035], { n: 14 }), '#3a3560', 'metal', [x, 0, z]], [new THREE.CylinderGeometry(.24, .28, .05, 28), '#3a3560', 'metal', [x, -.21, z]], [new THREE.CylinderGeometry(.17, .08, .06, 26), '#b98a35', 'metal', [x, h, z]], [new THREE.CylinderGeometry(.085, .095, .42, 26), '#fff0d2', 'food', [x, h + .23, z]], [ball(.03, .05, .03, 10), '#fff0d2', 'food', [x + .085, h + .36, z + .02]]);
    const f = put([[lock([[0, 0, 0], [.012, .09, 0], [0, .24, 0]], [.03, .062, .002], { n: 14 }), (a, b, c, u, v) => hue('#fff2c0', '#ff9a2e', sm(.25, 1, v)), 'glow']]); f.position.set(x, h + .43, z); const l = new THREE.PointLight('#ffa64d', 9, 6, 1.7); l.position.set(x, h + .7, z + .15); flames.push([f, l]); g.add(f, l); }
  const solid = put(rows); solid.receiveShadow = true; solid.castShadow = false; g.add(solid);
  // a magic circle on the step
  const ring = paint(512, 512, (x, w) => { const c = w / 2; x.translate(c, c); x.strokeStyle = '#ffd98a'; x.fillStyle = '#ffd98a'; x.shadowColor = '#ffb84d'; x.shadowBlur = 10; x.lineWidth = 4; for (const r of [238, 196]) { x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); } x.lineWidth = 3; for (const o of [0, Math.PI / 7]) { x.beginPath(); for (let i = 0; i <= 7; i++) { const a = o + i * 3 * TAU / 7; x[i ? 'lineTo' : 'moveTo'](Math.sin(a) * 194, -Math.cos(a) * 194); } if (!o) x.stroke(); }
    x.font = '900 25px Georgia'; x.textAlign = 'center'; x.textBaseline = 'middle'; '+ 7 × 3 − 9 ÷ 4 = 5 + 8 × 2 − 6 ÷ 1 ='.split(' ').forEach((t, i, l) => { x.save(); x.rotate(i / l.length * TAU); x.fillText(t, 0, -217); x.restore(); }); });
  const circle = new THREE.Mesh(new THREE.CircleGeometry(1.42, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ring, transparent: true, opacity: .45, depthWrite: false, blending: THREE.AdditiveBlending })); circle.position.y = .008; g.add(circle);
  scene.add(g); return { circle, tick(t) { flames.forEach(([f, l], i) => { const k = 1 + .12 * Math.sin(t * 9 + i * 2) * Math.sin(t * 5.3 + i) + .05 * Math.sin(t * 23 + i); f.scale.set(1, k, 1); f.rotation.z = .06 * Math.sin(t * 3 + i * 4); l.intensity = 9 * k; }); circle.rotation.y = t * .06; } };
}
return { build };
})();
