// The move from the flat castle to the 3D one runs once over every child's own record, so it has to be right the first time.
// It turns four thousand made-up wizards over and checks that nothing they had is lost, and that nothing they wear is still closed.
import fs from 'fs'
globalThis.localStorage = { getItem: () => null, setItem() {} }
const { to3d, mirror, STEPS, OPENS, curioFor, trinketFor, HAT_RUNES } = await import('./src/game/to3d.js'), S = await import('./src/store/storage.js'), T = await import('./src/game/trinkets.js'), F = await import('./src/game/skins.js')
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; if (bad < 20) console.log('  FAIL —', m) } }
let r = 7; const R = k => { r = (r * 16807) % 2147483647; return r % k }
// the lists as the 3D wizard has them
const src = fs.readFileSync(new URL('./public/3d/avatar.js', import.meta.url), 'utf8'), list = k => { const a = src.indexOf(`const ${k} = [`), b = src.indexOf('];', a); return [...src.slice(a, b).matchAll(/id: '(\w+)', name: '[^']*', step: (\d+)/g)].map(m => ({ id: m[1], step: +m[2] })) }, count = k => { const a = src.indexOf(`const ${k} = [`), b = src.indexOf(']];', a); return [...src.slice(a, b).matchAll(/\['/g)].length }
const steps = eval(src.match(/STEPS = (\[[\d, ]+\])/)[1]), A = { STEPS: steps, stepAt: p => steps.findLastIndex(s => p >= s), DYES: list('DYES'), TRIMS: list('TRIMS'), STAFFS: list('STAFFS'), SPELLS: list('SPELLS'), HATS: list('HATS') }; for (const k of ['FACES', 'SHAPES', 'SKINS', 'EYES', 'HAIRS', 'TINTS', 'BEARDS', 'ROBES']) A[k] = Array(count(k)).fill(true)
ok(JSON.stringify(STEPS) === JSON.stringify(A.STEPS), 'steps agree')
for (const [k, l] of [['dye', A.DYES], ['trim', A.TRIMS], ['staff', A.STAFFS], ['spell', A.SPELLS]]) ok(JSON.stringify(Object.entries(OPENS[k])) === JSON.stringify(l.map(x => [x.id, x.step])), k + ' agree')
const all = T.TRINKETS.flatMap(t => t.variants ? (Array.isArray(t.variants) ? t.variants : Object.values(t.variants)).map(v => t.id + ':' + (v.id || v.key)) : [t.id])
for (const id of all) { ok(id === 'witchhat' ? curioFor(id) === null : trinketFor(curioFor(id)) === id, 'there and back ' + id) }
const W = ['wren', 'kestrel', 'rook', 'lark', 'finch', 'pip']
for (let i = 0; i < 4000; i++) {
  const pts = [0, 40, 100, 250, 690, 1499, 1500, 2980, 5400, 9999, 14000, 26000][R(12)], forms = F.FORMS.filter(f => f.rank <= F.rankFor(pts).rank), own = all.filter(() => R(3) === 0), p = S.migrate({ name: 'Test' + i, passcode: '1234', wizard: W[R(6)], appearance: { skin: R(5), hairColor: R(5), eyeColor: R(6), beard: R(4), eyes: R(4) }, totalPoints: pts, stones: R(300), trinkets: own, wearing: own.filter(() => R(2)), equippedSkin: forms[R(forms.length)].id, chosen: { 1: 'leaf' }, bought: ['ember'], nest: 'bald', plays: 300, facts: { 'add:3:4': { n: 5 } }, skill: { addition: .4 } })
  const was = JSON.stringify(p), q = mirror(to3d(p)); ok(JSON.stringify(p) === was, 'the old record is not touched')
  for (const k of Object.keys(p)) if (!['stones', 'wearing', 'trinkets'].includes(k)) ok(JSON.stringify(p[k]) === JSON.stringify(q[k]), 'kept ' + k)
  ok(q.stones === p.stones + (own.includes('witchhat') ? HAT_RUNES : 0), 'runes'); ok(own.every(x => q.trinkets.includes(x)) && q.trinkets.length === own.length, 'still owns the old')
  ok(q.bought3d.length === own.filter(x => x !== 'witchhat').length, 'owns the new'); const st = A.stepAt(pts)
  for (const [k, l] of [['dye', A.DYES], ['trim', A.TRIMS], ['staff', A.STAFFS], ['spell', A.SPELLS], ['hat', A.HATS]]) { const e = l.find(x => x.id === q.look3d[k]); ok(e && e.step <= st, `${k} ${q.look3d[k]} is real and open at ${pts}`) }
  for (const [k, l] of [['face', A.FACES], ['shape', A.SHAPES], ['skin', A.SKINS], ['eyes', A.EYES], ['hair', A.HAIRS], ['tint', A.TINTS], ['beard', A.BEARDS], ['robe', A.ROBES]]) ok(l[q.look3d[k]], k)
  for (const k of ['daily', 'magicmap', 'cloak']) ok(T.worn(p, k) === T.worn(q, k), 'still works: ' + k)
  const again = mirror(to3d(q)); ok(JSON.stringify(again) === JSON.stringify(q), 'running it twice changes nothing')
  const more = to3d({ ...q, trinkets: [...q.trinkets, 'pendant'] }); ok(more.bought3d.includes('pendant'), 'bought elsewhere')
}
console.log(`  ${bad ? 'FAIL' : 'PASS'} — ${n} checks over 4,000 wizards, ${bad} failed`)
process.exit(bad ? 1 : 0)
