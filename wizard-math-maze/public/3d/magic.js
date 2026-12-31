// How each spell flies: MAGIC.build(scene, burst) gives cast(id, from, colors) and tick(dt). burst(place, colors, how many, speed, up) throws the little lights.
const MAGIC = (() => {
const S = () => CURIOS.starShape(.1), mix = (a, b, t) => '#' + LIFE.hue(a, b, t).getHexString();
const starOf = c => LIFE.put([[S(), c, 'spark', [0, 0, -.01]]]), fly = c => CURIOS.butterfly(c[0], mix(c[0], '#2a1240', .45), c[1], mix(c[1], '#5a2a80', .4));
function build(scene, burst) {
  const live = []; const add = o => { live.push(o); o.o && scene.add(o.o); }, end = o => { if (o.o) { scene.remove(o.o); o.o.traverse(m => m.geometry?.dispose()); } };
  const CAST = {
    sparks(p, c) { burst(p, c, 70, 2.1); },
    // seven stars that sweep up over the wizard and fall like rain
    stars(p, c) { burst(p, c, 24, 1.4); for (let i = 0; i < 7; i++) { const a = -.5 + i * .62, end = [Math.sin(a - .9) * (1.5 + i % 2 * .5), .25 + (i % 3) * .5, .9 + Math.cos(a) * .5], top = [(p.x + end[0]) / 2, 3.3 + (i % 3) * .28, .6]; add({ o: starOf(i % 3 ? '#ffd23a' : c[1]), t: -i * .13, long: 1.35, trail: 0, step(u, o) { const k = u * u * (3 - 2 * u) * .35 + u * .65, q = 1 - k; o.position.set(q * q * p.x + 2 * q * k * top[0] + k * k * end[0], q * q * p.y + 2 * q * k * top[1] + k * k * end[1], q * q * p.z + 2 * q * k * top[2] + k * k * end[2]); o.rotation.set(0, u * 5, u * 9); o.scale.setScalar(Math.min(1, u * 8) * (1.15 - .3 * u)); if ((this.trail += 1) % 2) burst(o.position, ['#ffe9a0', c[0]], 1, .12, .05); }, done: o => burst(o.position, ['#ffe9a0', c[0], c[1]], 12, 1.1, .5) }); } },
    // butterflies that flutter out of the staff and circle up and away
    butterflies(p, c) { burst(p, c, 30, 1.2); for (let i = 0; i < 10; i++) { const o = fly(i % 3 === 0 ? c : i % 3 === 1 ? [c[1], c[0]] : ['#ffd76a', c[0]]), a0 = Math.atan2(p.x, p.z), r1 = .9 + (i % 4) * .22, v = (i % 2 ? 1 : -1) * (1.5 + (i % 3) * .35), size = 1.05 + (i % 3) * .28; add({ o, t: -i * .11, long: 3.6, step(u, g) { const e = Math.min(1, u * 3.2), a = a0 + v * u * 2.6, r = p.r + (r1 - p.r) * e; g.position.set(Math.sin(a) * r, p.y + (.2 + (i % 5) * .24) * e + u * 1.25 + Math.sin(u * 17 + i) * .07, Math.cos(a) * r * .8 + .25); g.rotation.set(-.5 + Math.sin(u * 13 + i) * .2, a * .4, Math.sin(u * 9 + i * 2) * .4); g.scale.setScalar(size * Math.min(1, u * 9) * Math.min(1, (1 - u) * 6)); g.userData.flap(u * 3.6 * 3.4 + i); if (Math.random() < .12) burst(g.position, c, 1, .1, 0); } }); } },
    // rockets that climb to the window and open like flowers
    fireworks(p, c) { [[-1.35, 2.9, -.9], [1.3, 3.2, -1], [-.35, 3.55, -1.1], [.95, 2.45, -.5], [-1.1, 3.6, -1.1], [0, 3.1, -.8]].forEach((to, i) => { const two = [c, ['#ff8fc8', '#ffe28a'], ['#8fd6ff', '#ffffff'], c, ['#b8ec5a', '#fff2b0'], ['#c79bff', c[0]]][i], at = new THREE.Vector3(); add({ t: -i * .3, long: .55, step(u) { const k = 1 - (1 - u) ** 2; at.set(p.x + (to[0] - p.x) * k, p.y + (to[1] - p.y) * k, p.z + (to[2] - p.z) * k); burst(at, ['#fff2c0', two[0]], 2, .16, 0); }, done() { burst(at, two, 74, 2.1, .16, .9); burst(at, ['#ffffff'], 10, .9, .1); } }); }); },
  };
  return { cast(id, p, c) { p = p.clone(); p.r = Math.hypot(p.x, p.z); CAST[id](p, c); },
    tick(dt) { for (let i = live.length - 1; i >= 0; i--) { const s = live[i]; s.t += dt; if (s.o) s.o.visible = s.t > 0; if (s.t < 0) continue; const u = Math.min(1, s.t / s.long); s.step(u, s.o); if (u >= 1) { s.done?.(s.o); end(s); live.splice(i, 1); } } } };
}
// a still picture of each, for its button
const R = i => Math.abs(Math.sin(i * 127.1 + 3.7) * 43758.5453) % 1;
const still = (id, c) => { const g = new THREE.Group(), dot = (x, y, r, k) => [LIFE.ball(r, r, r, 12), k, 'glow', [x, y, 0]];
  if (id === 'sparks') g.add(LIFE.put(Array.from({ length: 46 }, (_, i) => { const a = i * 2.4, r = .12 + .85 * Math.sqrt(i / 46); return dot(Math.sin(a) * r, Math.cos(a) * r, .075 * (1.15 - r) + .012, i % 3 ? c[i % 2] : '#ffffff'); })));
  if (id === 'stars') [[.35, .4, 1.5], [-.45, -.05, 1.1], [.3, -.6, .85]].forEach(([x, y, s], n) => { const o = starOf('#ffd23a'); o.scale.setScalar(s * 2); o.position.set(x, y, .1); o.rotation.z = .3 + n; g.add(o, LIFE.put(Array.from({ length: 12 }, (_, i) => dot(x - (i + 1.5) * .085 * s, y + (i + 1.5) * .05 * s + Math.sin(i * 2) * .015, .045 * s * (1 - i / 13), i % 2 ? c[0] : '#fff0b8')))); });
  if (id === 'butterflies') [[-.36, .3, 2.6, .35], [.45, -.05, 2.1, -.3], [-.3, -.55, 1.7, .1]].forEach(([x, y, s, a], i) => { const o = fly(i % 2 ? [c[1], c[0]] : i ? ['#ffd76a', c[0]] : c); o.scale.setScalar(s); o.position.set(x, y, 0); o.rotation.z = a; g.add(o); });
  if (id === 'fireworks') [[-.3, .22, .72, c], [.48, -.3, .5, ['#ff8fc8', '#ffe28a']]].forEach(([x, y, k, q]) => g.add(LIFE.put(Array.from({ length: 14 }, (_, i) => Array.from({ length: 6 }, (_, j) => { const a = i / 14 * 6.283, r = k * (.2 + j * .15); return dot(x + Math.sin(a) * r, y + Math.cos(a) * r - j * j * .004, .012 + j * .0065, j > 3 ? q[1] : q[0]); })).flat())));
  return g; };
return { build, still };
})();
