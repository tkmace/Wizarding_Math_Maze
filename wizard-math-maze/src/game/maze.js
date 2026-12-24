import { nextQuestion } from './curriculum.js'
import { worn } from './trinkets.js'
import { gateFraction, roundPts } from './math.js'
import { gentler, atLevel, warmth } from './warmup.js'

export const WALL = 0, PATH = 1, DOOR = 2, START = 3, END = 4

// 0=East 1=South 2=West 3=North
export const FACING_ANGLES = [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]
export const FACING_DELTA  = [[0, 1], [1, 0], [0, -1], [-1, 0]] // [dRow, dCol]

const DIRS4 = [[-1, 0], [1, 0], [0, -1], [0, 1]]
const key = (r, c) => `${r},${c}`

// ─── Min-door Dijkstra ────────────────────────────────────────────────────────
// Doors cost 1, open floor costs 0, so the shortest path is the one that opens
// the FEWEST doors. If that number is under 3 we add another door, which is how
// we guarantee there is no cheap route to the exit that skips the maths.
export function findMinDoorPath(grid) {
  const H = grid.length, W = grid[0].length
  const dist = Array.from({ length: H }, () => Array(W).fill(Infinity))
  const prev = Array.from({ length: H }, () => Array(W).fill(null))
  dist[1][1] = 0
  const pq = [[0, 1, 1]]
  let endR = -1, endC = -1
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (grid[r][c] === END) { endR = r; endC = c }

  while (pq.length) {
    pq.sort((a, b) => a[0] - b[0])
    const [d, r, c] = pq.shift()
    if (d > dist[r][c]) continue
    for (const [dr, dc] of DIRS4) {
      const nr = r + dr, nc = c + dc
      if (nr < 0 || nr >= H || nc < 0 || nc >= W) continue
      const cell = grid[nr][nc]
      if (cell === WALL) continue
      const nd = d + (cell === DOOR ? 1 : 0)
      if (nd < dist[nr][nc]) { dist[nr][nc] = nd; prev[nr][nc] = [r, c]; pq.push([nd, nr, nc]) }
    }
  }

  const minCount = dist[endR]?.[endC] ?? 0
  const pathCells = []
  let r = endR, c = endC
  while (prev[r]?.[c]) {
    const [pr, pc] = prev[r][c]
    if (grid[r][c] === PATH) pathCells.push([r, c])
    r = pr; c = pc
  }
  return { minCount, pathCells }
}

// ─── Generator ────────────────────────────────────────────────────────────────
/**
 * Recursive-backtracker maze, then extra openings punched through so it has
 * loops rather than one tree-like corridor, then doors placed and topped up
 * until every route to the exit crosses at least 3 of them.
 *
 * Door questions come from the curriculum engine, so a maze quietly weights
 * itself toward the facts this player keeps missing.
 */
// ─── The room behind the bookcase ─────────────────────────────────────────────
//
// Camille's: "it would be cool if some of the magic bookshelves opened into
// something special." So one of the maze's own dead ends is walled up, and what
// closes it is a bookcase with light coming through it. Push it and it sinks
// into the floor. There are rune stones in the doorway for finding it, and in
// the room a spellbook with one sum in it that pays double.
//
// It is still WALL on the grid until it opens, so nothing else in the game has
// to know: not the map, not the compass, not the count of doors. A dead end is
// by definition on the way to nowhere, so closing one cannot cut anything off.

/** How many times over the spellbook's sum pays. */
export const SECRET_PAYS = 2
/** Rune stones in the doorway. */
export const SECRET_RUNES = 3
/** How often there is one, once she has found her first. Until then, always. */
const SECRET_CHANCE = 0.55

function hideRoom(g, R, C, profile) {
  if (profile?.seen?.secret && Math.random() > SECRET_CHANCE) return null
  const found = []
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    if (r + c < 2 || r + c > R + C - 4) continue            // not on the doorstep, either end
    const y = r * 2 + 1, x = c * 2 + 1
    const ways = DIRS4.filter(([dr, dc]) => g[y + dr][x + dc] !== WALL)
    if (ways.length !== 1) continue
    const [dr, dc] = ways[0]
    // Best at the end of a corridor, where she walks towards it.
    const ahead = g[y + dr * 3]?.[x + dc * 3]
    found.push({ at: [y, x], room: key(y, x), shelf: key(y + dr, x + dc), way: [y + dr, x + dc], ahead: ahead !== undefined && ahead !== WALL })
  }
  const best = found.filter(f => f.ahead)
  const from = best.length ? best : found
  if (!from.length) return null
  const it = from[Math.floor(Math.random() * from.length)]
  g[it.way[0]][it.way[1]] = WALL
  return it
}

/** Is this the bookcase, still shut? */
export const isShelf = (maze, r, c) => !!maze?.secret && !maze.secret.open && maze.secret.shelf === key(r, c)

/** Open it. Returns a new maze; the stones are waiting in the doorway. */
export function openSecret(maze) {
  const [r, c] = maze.secret.shelf.split(',').map(Number)
  const grid = maze.grid.map(row => [...row])
  grid[r][c] = PATH
  return {
    ...maze, grid,
    stones: { ...maze.stones, [maze.secret.shelf]: SECRET_RUNES },
    secret: { ...maze.secret, open: true },
  }
}

/** What the one special rune in each maze is worth. */
export const GREAT_RUNE = 5

/**
 * The reachable cell from `cells` that is furthest from (r0,c0) by actual
 * walking distance — not by straight line, which in a maze is nearly meaningless.
 */
function farthestFrom(g, r0, c0, cells) {
  if (!cells?.length) return null
  const H = g.length, W = g[0].length
  const dist = Array.from({ length: H }, () => Array(W).fill(-1))
  dist[r0][c0] = 0
  const q = [[r0, c0]]
  for (let i = 0; i < q.length; i++) {
    const [r, c] = q[i]
    for (const [dr, dc] of DIRS4) {
      const nr = r + dr, nc = c + dc
      if (nr < 0 || nr >= H || nc < 0 || nc >= W) continue
      if (g[nr][nc] === WALL || dist[nr][nc] >= 0) continue
      dist[nr][nc] = dist[r][c] + 1
      q.push([nr, nc])
    }
  }
  let best = null, bestD = -1
  for (const [r, c] of cells) {
    if (dist[r][c] > bestD) { bestD = dist[r][c]; best = [r, c] }
  }
  return bestD > 0 ? best : null
}

// ─── How big a maze is ────────────────────────────────────────────────────────
//
// Camille: "I would like for the size of the maze to slowly progress and get
// bigger as you go, as you play for longer and as your point total gets higher
// — with the same amount of gates, but more space between. The exit will still
// have the same number of points needed to get out."
//
// That turns out to be nearly free, because nothing about a maze's CONTENT is
// expressed in terms of its size. The door count is `6 + random(4)` plus
// whatever the minimum-path top-up adds, the stone count is `6 + perks.stones`,
// and the exit gate asks for a SHARE of the points the doors in this maze are
// actually worth. So widening the grid spreads the same gates over more ground
// and leaves the gate exactly where it was — which is the whole of what she
// asked for.
//
// It grows on whichever ladder she is further along, not on both: a child who
// plays in long sessions and a child who plays short sharp ones should both see
// the castle open up. And it grows SLOWLY. Four steps, the last of them a long
// way off, because an empty corridor is not a reward — the pleasure is in the
// place feeling bigger, and that is spent in one step if it all arrives at once.

export const ROOMS_MIN = 6
export const ROOMS_MAX = 9

/** Hours of play, and lifetime points, at which the maze gains a room. */
const HOUR_STEPS = [1.5, 4, 9]
const POINT_STEPS = [1500, 5000, 12000]

const stepsPassed = (value, ladder) => ladder.filter(v => value >= v).length

/**
 * Rooms across (and down) for this player's next maze: 6 to 9, which is a grid
 * of 13x13 up to 19x19.
 */
export function mazeRooms(profile) {
  const hours = Math.max(0, profile?.stats?.playMs || 0) / 3600000
  const points = Math.max(0, profile?.totalPoints || 0)
  const grown = Math.max(stepsPassed(hours, HOUR_STEPS), stepsPassed(points, POINT_STEPS))
  return Math.min(ROOMS_MAX, ROOMS_MIN + grown)
}

/**
 * What she is working towards, for the castle to mention — `null` once the
 * maze is as big as it gets. Points rather than hours, because a child can see
 * her points go up and cannot see her hours.
 */
export function nextRoomAt(profile) {
  const grown = mazeRooms(profile) - ROOMS_MIN
  // The step she has NOT already been given. A player who grew on the hours
  // ladder has passed point thresholds she never needed, and naming one of
  // those as her next goal would be a target she had already met.
  return grown >= HOUR_STEPS.length ? null : (POINT_STEPS[grown] ?? null)
}

export function genMaze(ops, dk, profile, perks = {}, rooms = mazeRooms(profile), warm = profile?.warm || 0) {
  const R = rooms, C = rooms, H = R * 2 + 1, W = C * 2 + 1
  const g = Array.from({ length: H }, () => Array(W).fill(WALL))
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) g[r * 2 + 1][c * 2 + 1] = PATH

  const vis = Array.from({ length: R }, () => Array(C).fill(false))
  ;(function carve(r, c) {
    vis[r][c] = true
    for (const [dr, dc] of [...DIRS4].sort(() => Math.random() - 0.5)) {
      const nr = r + dr, nc = c + dc
      if (nr >= 0 && nr < R && nc >= 0 && nc < C && !vis[nr][nc]) {
        g[r * 2 + 1 + dr][c * 2 + 1 + dc] = PATH
        carve(nr, nc)
      }
    }
  })(0, 0)

  const secret = hideRoom(g, R, C, profile)

  // Punch extra openings so there are alternate routes (and dead ends are rarer).
  //
  // A FIXED number of them, not a fixed density. Scaling this with the grid
  // was what made a grown maze a different game rather than a roomier one: a
  // nineteen-square maze with proportionally as many shortcuts has far more
  // ways from the start to the exit, and the door-placing loop below then has
  // to bar all of them. Keeping the count flat means a bigger maze is a longer
  // walk with the same number of choices in it, which is what "more space
  // between" means.
  let extra = Math.floor(ROOMS_MIN * ROOMS_MIN * 0.35), attempt = 0
  while (extra > 0 && attempt < 600) {
    const r = 1 + Math.floor(Math.random() * (H - 2))
    const c = 1 + Math.floor(Math.random() * (W - 2))
    if (g[r][c] === WALL && !(secret && Math.abs(r - secret.at[0]) + Math.abs(c - secret.at[1]) === 1)) {
      const horiz = r % 2 === 1 && c % 2 === 0 && g[r][c - 1] === PATH && g[r][c + 1] === PATH
      const vert  = r % 2 === 0 && c % 2 === 1 && g[r - 1][c] === PATH && g[r + 1][c] === PATH
      if (horiz || vert) { g[r][c] = PATH; extra-- }
    }
    attempt++
  }

  g[1][1] = START
  g[H - 2][W - 2] = END

  const nearStart = (r, c) => r <= 2 && c <= 2
  const nearEnd   = (r, c) => r >= H - 3 && c >= W - 3
  const open = []
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++)
    if (g[r][c] === PATH && !nearStart(r, c) && !nearEnd(r, c) && key(r, c) !== secret?.room) open.push([r, c])
  open.sort(() => Math.random() - 0.5)

  const dq = {}
  const recent = []
  const addDoor = (r, c) => {
    const q = nextQuestion({ ...profile, settings: { ...(profile?.settings || {}), diff: dk } }, ops, dk, recent)
    recent.push(q.key)
    if (recent.length > 4) recent.shift()
    g[r][c] = DOOR
    dq[key(r, c)] = q
  }

  // Doors, in two passes, and the ORDER of the two matters more than it looks.
  //
  // First the invariant: the easiest way from the start to the exit has to
  // pass at least three doors, or she can walk out of a maths game without
  // answering anything. This loop bars the cheapest route, finds the new
  // cheapest route, and bars that, until three is unavoidable.
  //
  // Only then the decoration: random doors up to the usual number, and only if
  // the first pass has not already placed that many.
  //
  // Eleven to fourteen is not a new figure — it is what mazes have always
  // actually contained. The old code asked for six to nine and then let the
  // minimum-route loop pile more on top, and the average that reached a child
  // was just under thirteen. Writing the real number down is what makes the
  // count the same at every size: the necessary pass costs about ten doors in
  // a small maze and about nine in a big one, and the decorating pass tops
  // both up to the same place.
  //
  // It used to be the other way round — nine random doors, then the loop — and
  // the maze-growing change turned that into a bug. The loop's workload
  // depends on how many routes exist, so a bigger maze got every random door
  // PLUS a longer top-up: thirteen doors at six rooms and eighteen at nine,
  // which is not "the same amount of gates" and quietly moved the exit gate
  // with it, since the gate asks for a share of what the doors are worth.
  // Doing the necessary pass first means the random pass absorbs it.
  let guard = 0
  while (guard++ < 60) {
    const { minCount, pathCells } = findMinDoorPath(g)
    if (minCount >= 3) break
    const cands = pathCells.filter(([r, c]) => !nearStart(r, c) && !nearEnd(r, c))
    if (!cands.length) break
    const [r, c] = cands[Math.floor(Math.random() * cands.length)]
    addDoor(r, c)
  }

  const target = 11 + Math.floor(Math.random() * 4)
  for (const [r, c] of open) {
    if (Object.keys(dq).length >= target) break
    if (g[r][c] === PATH) addDoor(r, c)
  }

  // ── Rune stones ────────────────────────────────────────────────────────────
  // Each key maps to what that stone is WORTH, not to `true`. Four a maze was
  // too thin once there was anything to spend them on: the cheapest thing in
  // the shop took two mazes and the cheapest robe took five, so picking one up
  // was an event with no consequence attached.
  const stones = {}
  const stoneCount = 6 + (perks.stones || 0)
  const flat = open.filter(([r, c]) => g[r][c] === PATH)
  for (const [r, c] of flat.slice(0, stoneCount)) stones[key(r, c)] = 1

  // The Great Rune: one a maze, worth five, and put as far from the door she
  // came in by as this maze allows. It is the only pickup worth a detour, which
  // is the point — a maze where the only reason to leave the shortest path is
  // one more ordinary stone is a maze nobody explores.
  const far = farthestFrom(g, 1, 1, flat.slice(stoneCount))
  if (far) stones[key(far[0], far[1])] = GREAT_RUNE



  if (warm > 0) warmDoors(g, dq, ops, dk, profile, warm)

  // "True sight": a few doors show their numbers legibly from a distance
  // instead of the usual blur. This is the Seer perk made visible.
  const doorKeys = Object.keys(dq)
  for (let i = 0; i < Math.min(perks.seer || 0, doorKeys.length); i++) {
    dq[doorKeys[i]] = { ...dq[doorKeys[i]], clear: true }
  }

  // The exit gate. Requiring a SHARE of what this maze actually contains means
  // it's always reachable by construction, however many doors happened to be
  // placed — a fixed target could strand her in a maze that generated few.
  const pointsAvailable = doorKeys.reduce((s, k) => s + (dq[k].basePts || 0), 0)
  const share = warm > 0 ? Math.min(0.45, gateFraction(dk, profile, ops)) : gateFraction(dk, profile, ops)
  const frac = Math.max(0.2, share - (perks.gate || 0))
  const pointsRequired = Math.min(pointsAvailable, roundPts(pointsAvailable * frac))

  // The spellbook in the hidden room. After the gate has been worked out, so
  // that finding it can only ever help and missing it costs nothing.
  if (secret) {
    const e = warm > 0 ? gentler(dk, profile, warmth(warm, 0.5)) : { diff: dk, profile }
    const q = nextQuestion(e.profile, ops, e.diff, recent, !(warm > 0))
    const pts = roundPts(q.basePts * SECRET_PAYS)
    dq[secret.room] = { ...q, secret: true, basePts: pts, curPts: pts }
  }

  const seen = Array.from({ length: H }, () => Array(W).fill(false))
  revealFrom(seen, g, 1, 1, fogDepth(profile))

  return {
    grid: g, dq, stones, seen,
    secret: secret && { shelf: secret.shelf, room: secret.room, open: false },
    doorTotal: doorKeys.length,
    pointsAvailable, pointsRequired,
  }
}

/**
 * Make the doors nearest the way in easy, and let them grow towards her own
 * level as she gets further from it. See game/warmup.js for when and why.
 */
function warmDoors(g, dq, ops, dk, profile, warm) {
  const dist = new Map([[key(1, 1), 0]])
  const q = [[1, 1]]
  while (q.length) {
    const [r, c] = q.shift()
    for (const [dr, dc] of DIRS4) {
      const k = key(r + dr, c + dc)
      const cell = g[r + dr]?.[c + dc]
      if (cell === undefined || cell === WALL || dist.has(k)) continue
      dist.set(k, dist.get(key(r, c)) + 1)
      q.push([r + dr, c + dc])
    }
  }
  const doors = Object.keys(dq).sort((a, b) => dist.get(a) - dist.get(b))
  const recent = []
  doors.forEach((k, i) => {
    const e = gentler(dk, profile, warmth(warm, i / Math.max(1, doors.length - 1)))
    dq[k] = nextQuestion(e.profile, ops, e.diff, recent, false)
    recent.push(dq[k].key)
    if (recent.length > 4) recent.shift()
  })
}

/**
 * She is stuck: make what is still ahead of her easier, now.
 *
 * Every sum in a maze is chosen when the maze is made, so Wizard's Sense backing
 * off after a miss did nothing at all until the NEXT maze — and a child who has
 * frozen does not get to the next maze. This rewrites the doors she has not
 * opened yet, one step down. The door in front of her is left alone (it is about
 * to show her how), and so is any door whose sum she has already read.
 *
 * Once per door, so one bad door is one step. Easier doors pay less, and the
 * exit asks for less in the same proportion, so it is never further away than it
 * was. Nothing on screen says it happened.
 */
const EASE_STEP = 0.18

/** The biggest number in a sum, the answer included. */
const sizeOf = q => Math.max(q.a, q.ans)

export function easeMaze(maze, profile, doorKey) {
  if (!maze || maze.eased?.[doorKey]) return maze
  const dq = { ...maze.dq }
  let lost = 0
  for (const [k, q] of Object.entries(dq)) {
    if (k === doorKey || q.secret || maze.openedAt?.[k] || q.clear || !(q.level > 0.02)) continue
    const e = atLevel(profile, q.op, Math.max(0, q.level - EASE_STEP))
    // Level is a range, not a promise: one step down from 2 x 1 can still draw
    // 3 x 4. A door that would come out bigger is left exactly as it was.
    const next = nextQuestion(e.profile, [q.op], e.diff, [], false)
    if (sizeOf(next) >= sizeOf(q)) continue
    dq[k] = next
    lost += q.basePts - next.basePts
  }
  const had = maze.pointsAvailable || 0
  const left = Math.max(0, had - Math.max(0, lost))
  return {
    ...maze, dq,
    eased: { ...(maze.eased || {}), [doorKey]: true },
    pointsAvailable: left,
    pointsRequired: had > 0 ? Math.min(maze.pointsRequired, Math.round(maze.pointsRequired * left / had)) : 0,
  }
}

/**
 * What lies immediately ahead, to the left, to the right and behind — in the
 * player's own frame of reference.
 *
 * The UI signposts these at the edges of the screen. They date from when the
 * camera stood in the middle of her square, from where no sane field of view can
 * show an opening at 90 degrees. It stands behind her now and the openings are
 * in the picture, but a name and an arrow still help.
 */
export function openings(grid, row, col, facing) {
  const rel = [0, 1, 2, 3].map(turn => {
    const f = (facing + turn) % 4
    const [dr, dc] = FACING_DELTA[f]
    const cell = grid[row + dr]?.[col + dc]
    return cell === undefined ? WALL : cell
  })
  // rel[0] ahead, rel[1] right, rel[2] behind, rel[3] left
  return { ahead: rel[0], right: rel[1], behind: rel[2], left: rel[3] }
}

export const isOpen = cell => cell === PATH || cell === DOOR || cell === END || cell === START

// ─── Fog of war ───────────────────────────────────────────────────────────────
/**
 * Reveal the corridor the player is standing in, out to `depth` steps through
 * open cells, plus the walls touching anything revealed (so the map reads as
 * solid rooms rather than a scatter of dots). Mutates `seen` in place and
 * returns the number of newly revealed cells.
 */
// How far the fog pulls back. Camille asked the Magic Map to "clear the fog a
// bit wider than usual around the maze in the top right corner" — that corner
// is the minimap, and the fog it draws is this. Two steps further is enough to
// show the junction beyond the one you are standing at, which is the whole
// difference between feeling your way and reading the place.
export const FOG_NEAR = 4
export const FOG_MAP = 6
export const fogDepth = profile => (worn(profile, 'magicmap') ? FOG_MAP : FOG_NEAR)

export function revealFrom(seen, grid, row, col, depth = FOG_NEAR) {
  const H = grid.length, W = grid[0].length
  let added = 0
  const mark = (r, c) => {
    if (r < 0 || r >= H || c < 0 || c >= W) return
    if (!seen[r][c]) { seen[r][c] = true; added++ }
  }
  const q = [[row, col, 0]]
  const done = new Set([key(row, col)])
  mark(row, col)
  while (q.length) {
    const [r, c, d] = q.shift()
    for (const [dr, dc] of DIRS4) {
      const nr = r + dr, nc = c + dc
      if (nr < 0 || nr >= H || nc < 0 || nc >= W) continue
      mark(nr, nc)                                // walls get revealed as edges
      if (grid[nr][nc] === WALL || d + 1 > depth) continue
      const k = key(nr, nc)
      if (done.has(k)) continue
      done.add(k)
      q.push([nr, nc, d + 1])
    }
  }
  return added
}

// ─── Guidance ─────────────────────────────────────────────────────────────────
/**
 * Bearing (world radians) of the first step toward the nearest unsolved door,
 * or toward the exit once every door on the way is open. Returns null if there
 * is nothing to point at.
 */
export function guideBearing(grid, row, col) {
  const H = grid.length, W = grid[0].length
  let anyDoor = false
  for (let r = 0; r < H && !anyDoor; r++) for (let c = 0; c < W; c++) if (grid[r][c] === DOOR) { anyDoor = true; break }
  const target = anyDoor ? DOOR : END

  const prev = new Map()
  const q = [[row, col]]
  prev.set(key(row, col), null)
  let found = null
  while (q.length && !found) {
    const [r, c] = q.shift()
    for (const [dr, dc] of DIRS4) {
      const nr = r + dr, nc = c + dc
      if (nr < 0 || nr >= H || nc < 0 || nc >= W) continue
      const k = key(nr, nc)
      if (prev.has(k)) continue
      const cell = grid[nr][nc]
      if (cell === WALL) continue
      prev.set(k, [r, c])
      if (cell === target) { found = [nr, nc]; break }
      if (cell !== DOOR) q.push([nr, nc])   // unsolved doors block the route
    }
  }
  if (!found) return null

  // Walk back to the step immediately after the player.
  let cur = found, back = prev.get(key(...found))
  while (back && !(back[0] === row && back[1] === col)) { cur = back; back = prev.get(key(...back)) }
  const dr = cur[0] - row, dc = cur[1] - col
  return { angle: Math.atan2(dr, dc), target: anyDoor ? 'door' : 'exit', cell: found }
}

export const cellKey = key
