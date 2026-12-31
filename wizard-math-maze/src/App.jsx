import { useState, useRef, useCallback, useEffect, useMemo } from 'react'
import { genMaze, easeMaze, isShelf, openSecret, GREAT_RUNE, revealFrom, fogDepth, ROOMS_MIN, WALL, PATH, DOOR, END, FACING_DELTA, cellKey } from './game/maze.js'
import { recordAnswer } from './game/curriculum.js'
import { roundPts, SENSE } from './game/math.js'
import { warmUp, gentler, warmth, STUCK_MS } from './game/warmup.js'
import { trinketById, buyTrinketState, ownsTrinket, wearList, variantKey, worn } from './game/trinkets.js'
import { formById, rankFor, pendingRanks, activePerks, buyState, STARTER } from './game/skins.js'
import { creaturesOn, encounterAt, holdEncounter, releaseEncounter, encounterReward, duelIsTimed } from './game/encounters.js'
import { hasNest } from './game/nests.js'
import { seenTip } from './game/tips.js'
import * as sfx from './engine/sound.js'
import { welcomeBack } from './game/welcome.js'
import { saveProfile } from './store/storage.js'
import { syncEnabled, push as cloudPush, freshPhrase, setRecovery } from './store/sync.js'
import { CSS, C, sans, serif, btn, panel } from './ui/theme.js'
import StarField from './ui/StarField.jsx'
import Login from './ui/Login.jsx'
import Hub from './ui/Hub.jsx'
import WelcomeBack from './ui/WelcomeBack.jsx'
import { ShowWords } from './ui/RecoveryWords.jsx'
import GameView from './ui/GameView.jsx'
import MathDoor from './ui/MathDoor.jsx'
import Wardrobe from './ui/Wardrobe.jsx'
import Shop from './ui/Shop.jsx'
import Daily from './ui/Daily.jsx'
import WinScreen from './ui/WinScreen.jsx'
import ParentReport from './ui/ParentReport.jsx'
import SkinChoice from './ui/SkinChoice.jsx'
import LookPicker from './ui/LookPicker.jsx'
import NestPicker from './ui/NestPicker.jsx'
import Encounter from './ui/Encounter.jsx'
import Win3d from './ui/Win3d.jsx'
import Battle from './ui/Battle.jsx'
import { stageNow } from './engine/stage3d.js'
import { FACES, pieceAt, wingAt } from './engine/walls.js'
import { CREATURES } from './engine/creatureSprite.js'
import Attunement from './ui/Attunement.jsx'
import PracticePicker from './ui/PracticePicker.jsx'
import TuningOffer from './ui/TuningOffer.jsx'
import WizardPicker from './ui/WizardPicker.jsx'
import { wizardById } from './game/wizards.js'
import Coach from './ui/Coach.jsx'
import { TryBuilder } from './ui/Try.jsx'
import Castle from './ui/Castle.jsx'
import { lastPlayer, newPlayer, players, samplePlayer, SAMPLES, savePlayer } from './store/players.js'
import { can3d } from './engine/photo.js'
import { mirror, oldFromLook, to3d } from './game/to3d.js'
import Gate from './ui/Gate.jsx'
import Moved from './ui/Moved.jsx'

// TRY is the private copy: no passcodes and no cloud, and buttons for trying things out.
const TRY = import.meta.env.VITE_TRY === '1'
// The 3D castle, wherever it can be drawn. A device without 3D keeps the flat one, with everything she has.
const D3 = TRY || can3d
const keep = p => TRY ? savePlayer(p) : saveProfile(p)
const CAST_MS = D3 ? 520 : 0   // her spell crosses to the door before the door gives way
const DISSOLVE_MS = 620
const SINK_MS = 1300         // a bookcase going down into the floor
const AMBUSH_MS = 760       // the creature lands in the corridor before the pop-up
const blankRun = () => ({ points: 0, doors: 0, answered: 0, correct: 0, fast: 0, startedAt: Date.now() })

export default function App() {
  const [profile, setProfile] = useState(() => TRY ? lastPlayer() : null)
  const [screen, setScreen] = useState(TRY ? 'hub' : 'login')
  const look3d = D3 ? profile?.look3d : null
  const [building, setBuilding] = useState(false)
  const arrived = useRef(false), [door, setDoor] = useState(0)     // the hall asks who is playing only once a visit
  const [welcome, setWelcome] = useState(null)   // the returning-wizard card, if she is one
  // The recovery card the castle is showing right now, if any. There is no
  // prompt and no nudge: this only ever opens because somebody pressed the
  // button for it. See docs/recovery.md on why it is opt-in.
  const [words, setWords] = useState(null)
  const [wordsBusy, setWordsBusy] = useState(false)

  // iOS will not let an AudioContext run unless it was created inside a user
  // gesture, and one made at page load is born suspended and stays silent with
  // no error to say why. So: the first tap anywhere starts the clock, once.
  // It keeps listening until there is actually a running clock, rather than
  // giving up after one tap. The first version unhooked itself on the first
  // pointerdown whether or not that tap had worked — and on a tablet it often
  // does not, so a single unlucky first touch meant silence for the whole
  // session with nothing to say why. Several event names because Safari has
  // historically honoured touchend and click for this and not pointerdown.
  const [audioReady, setAudioReady] = useState(false)
  useEffect(() => {
    const EVENTS = ['pointerdown', 'touchend', 'click', 'keydown']
    const go = () => {
      sfx.wakeSound()
      // resume() is async, so ask again in a moment rather than now.
      setTimeout(() => {
        const ok = sfx.soundReady()
        setAudioReady(ok)
        if (ok) EVENTS.forEach(e => window.removeEventListener(e, go))
      }, 60)
    }
    EVENTS.forEach(e => window.addEventListener(e, go))
    return () => EVENTS.forEach(e => window.removeEventListener(e, go))
  }, [])

  useEffect(() => { sfx.soundEnabled(profile?.settings?.sound !== false) },
    [profile?.settings?.sound])
  const screenRef = useRef(screen)
  screenRef.current = screen
  const [ops, setOps] = useState(new Set(['addition']))
  const [diff, setDiff] = useState(SENSE)

  const [maze, setMaze] = useState(null)
  const [pos, setPos] = useState({ row: 1, col: 1, facing: 0 })
  const posRef = useRef(pos)
  posRef.current = pos

  const [doorQ, setDoorQ] = useState(null)
  // Where the shop was opened from, so its way out goes back there.
  const shopFrom = useRef('wardrobe')
  // Which operations the next Attunement should measure. Null means "whatever
  // she is practising", which is what the ceremony has always used.
  const [attuneOps, setAttuneOps] = useState(null)
  // True when she has just been asked what to practise, so the ceremony does
  // not put the same question up a second time.
  const [askedOps, setAskedOps] = useState(false)
  // Where the verdict lets her out: back to the castle, or straight into the
  // maze she was trying to start when the offer interrupted her.
  const afterAttune = useRef('hub')
  const [doorCell, setDoorCell] = useState(null)
  const [run, setRun] = useState(blankRun)
  const runRef = useRef(run)
  runRef.current = run
  const [effects, setEffects] = useState([])
  const [popup, setPopup] = useState(null)
  const [flare, setFlare] = useState(0)
  const [newRank, setNewRank] = useState(null)
  const [encounter, setEncounter] = useState(null)
  // The first-run explanations. `tip` is the one on screen; the ref lets the
  // movement handler refuse to walk while one is up, since the card covers the
  // maze and a held arrow key would otherwise carry on behind it.
  const [tip, setTip] = useState(null)
  const tipRef = useRef(null)
  tipRef.current = tip
  // An encounter is queued with a short delay so the step finishes animating.
  // Without this flag, a door bumped inside that window opened BOTH overlays.
  const encPending = useRef(false)
  const encState = useRef({ count: 0, lastAt: -99 })
  // The square she stepped in from, and the creature standing on the square
  // she stepped into. Both only matter while an encounter card is up.
  const cameFrom = useRef(null)
  const encHere = useRef(null)
  const steps = useRef(0)
  const mazeSeq = useRef(0)

  const perks = useMemo(() => activePerks(profile), [profile])
  const pending = useMemo(() => (profile ? pendingRanks(profile) : []), [profile])
  if (TRY) window.__try = { ...window.__try, maze, pos, doorQ, encounter, screen }     // for the pictures that test this copy
  const gateMet = !maze || run.points >= (maze.pointsRequired || 0)

  // --- Persistence -----------------------------------------------------------
  // Local storage is written straight through, so closing the tab mid-maze never
  // loses points she just earned. The cloud copy is NOT written here — that
  // would be one request per correct answer. See `syncUp`.
  const commit = useCallback(next => {
    const now = D3 ? mirror(next) : next
    setProfile(now)
    keep(now)
    return now
  }, [])

  const profileRef = useRef(null)
  profileRef.current = profile

  const syncUp = useCallback(() => {
    const p = profileRef.current
    if (p && syncEnabled()) cloudPush(p)
  }, [])

  // Show an explanation the first time its moment arrives, and never again.
  const teach = useCallback(id => {
    const p = profileRef.current
    if (p && !seenTip(p, id)) setTip(id)
  }, [])

  const learned = useCallback(() => {
    const id = tipRef.current
    setTip(null)
    const p = profileRef.current
    if (id && p) commit({ ...p, seen: { ...(p.seen || {}), [id]: true } })
  }, [commit])

  const enter = useCallback(p => {
    // Decided here, before anything calls saveProfile: saving stamps lastPlayed
    // with now, and the gap since her last visit is the only evidence that she
    // has been away at all.
    const gift = welcomeBack(p)
    // Here rather than in migrate(), because this runs after the cloud copy has
    // been merged in, and a repair that runs before a merge has not run at all.
    const ready = warmUp(p, gift)
    const next = gift
      ? { ...ready, totalPoints: (p.totalPoints || 0) + gift.points, awayGiftAt: gift.at }
      : ready
    setWelcome(gift)
    commit(D3 ? to3d(next) : next)
    setOps(new Set(next.settings?.ops?.length ? next.settings.ops : ['addition']))
    setDiff(next.settings?.diff || SENSE)
    setScreen('hub')
  }, [commit])

  useEffect(() => {
    if (!profile) return
    const settings = { ...profile.settings, ops: [...ops], diff }
    if (JSON.stringify(settings) === JSON.stringify(profile.settings)) return
    commit({ ...profile, settings })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ops, diff])

  useEffect(() => {
    if (screen === 'hub') syncUp()
  }, [screen, syncUp])

  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') syncUp() }
    window.addEventListener('pagehide', syncUp)
    document.addEventListener('visibilitychange', onHide)
    return () => {
      window.removeEventListener('pagehide', syncUp)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [syncUp])

  // A rank she's reached but not chosen a form for is owed a pick. Collect it
  // the moment she's back in the castle rather than interrupting a maze.
  useEffect(() => {
    if (screen !== 'hub') return
    if (TRY) return
    // Who she is comes first. A nest is a team you join and the Attunement is
    // something done to you; this is the one that is simply hers, so it is not
    // third in a queue behind the other two.
    if (profile && !profile.wizard) { if (D3) setBuilding(true); else setScreen('wizard'); return }
    if (profile && !hasNest(profile)) { setScreen('nest'); return }
    if (pending.length && !D3) setScreen('pick')
  }, [screen, pending.length, profile])

  // --- Start a maze ----------------------------------------------------------
  /**
   * Operations she is about to play that the castle has never measured.
   *
   * Only once she has been through the Attunement at all — a wizard who has
   * not is on her way to the whole ceremony anyway.
   */
  const untuned = useCallback(() => {
    if (!profile?.attuned) return []
    const done = profile.attunedOps || []
    return [...ops].filter(k => !done.includes(k))
  }, [profile, ops])

  const playNow = useCallback(() => {
    const m = genMaze(ops, diff, profile, perks)
    m.id = ++mazeSeq.current
    setMaze(m)
    setPos({ row: 1, col: 1, facing: 0 })
    setRun(blankRun())
    setDoorQ(null); setDoorCell(null); setEffects([]); setNewRank(null)
    setEncounter(null)
    encPending.current = false
    encState.current = { count: 0, lastAt: -99 }
    cameFrom.current = null
    encHere.current = null
    steps.current = 0
    sfx.page()
    setScreen('game')
    teach('maze')
    // The castle opening up, said once per size. Keyed by the size itself, so
    // each of the three steps gets its own announcement and none of them ever
    // repeats — `seen` already does exactly this job for every other
    // first-time explanation.
    const rooms = (m.grid.length - 1) / 2
    if (rooms > ROOMS_MIN) teach(`grown${rooms}`)
  }, [ops, diff, profile, perks, teach])

  const startGame = useCallback(() => {
    // The moment she walks in with something new is the moment to offer to
    // measure it. Asked here rather than on the hub, where the question would
    // arrive while she was thinking about something else.
    const fresh = untuned()
    if (fresh.length) { setAttuneOps(fresh); setScreen('tuning'); return }
    playNow()
  }, [untuned, playNow])


  const toggleOp = useCallback(k => setOps(prev => {
    const n = new Set(prev)
    if (n.has(k)) { if (n.size > 1) n.delete(k) } else n.add(k)
    return n
  }), [])

  // A message over the maze. Anything asked to stay up for longer than a beat
  // gets the holding animation as well as the longer timeout — otherwise the
  // CSS faded it out on its own schedule and the extra time bought nothing.
  const say = useCallback((text, ms = 1500) => {
    setPopup({ text, k: Date.now(), long: ms >= 2200 })
    setTimeout(() => setPopup(null), ms)
  }, [])

  // Creatures warm up too: an easy first corridor with a full-strength duel in it
  // would not be one, and at the gentler level the duel's clock usually stays off.
  const meet = useMemo(
    () => (profile?.warm > 0 ? gentler(diff, profile, warmth(profile.warm, 0.25)) : { diff, profile }),
    [diff, profile])

  // --- Movement --------------------------------------------------------------
  const act = useCallback(action => {
    // Nothing moves unless the maze is actually on screen. Belt and braces
    // against a stuck repeat: the pad already cancels itself on unmount, and a
    // move that arrives anyway is dropped here rather than walking her through
    // a maze she is no longer looking at.
    if (screenRef.current !== 'game') return
    if (tipRef.current) return
    if (doorQ || encounter || encPending.current || !maze) return
    const cur = posRef.current
    const { row, col, facing } = cur

    if (action === 'turnLeft')  { sfx.turn(); setPos({ row, col, facing: (facing + 3) % 4 }); return }
    if (action === 'turnRight') { sfx.turn(); setPos({ row, col, facing: (facing + 1) % 4 }); return }

    const [dr, dc] = action === 'forward' ? FACING_DELTA[facing] : FACING_DELTA[(facing + 2) % 4]
    const nr = row + dr, nc = col + dc
    const cell = maze.grid[nr]?.[nc]
    // Walking into a wall is silent. A child holding the forward key against
    // stone would otherwise get the one sound in the game that repeats twenty
    // times a second, and it would be a dull knock telling her she is stuck.
    if (action === 'forward' && isShelf(maze, nr, nc)) {
      const start = performance.now()
      sfx.bookcase()
      setEffects(e => [...e, { kind: 'sink', mapX: nc, mapY: nr, facing, start, dur: SINK_MS }])
      setTimeout(() => setEffects(e => e.filter(x => x.start !== start)), SINK_MS)
      setMaze(m => openSecret(m))
      // Not a tip with a card: nobody should have this explained to them. It is
      // remembered so that the next one can be a surprise again.
      if (!profile.seen?.secret) commit({ ...profile, seen: { ...(profile.seen || {}), secret: true } })
      return
    }
    if (cell === undefined || cell === WALL) return
    if (effects.some(e => e.kind === 'sink')) return            // it is still going down

    // The spellbook fills its little room, so it opens from the doorway, exactly
    // as a door does.
    if (cell === DOOR || maze.dq[cellKey(nr, nc)]?.secret) {
      const dk = cellKey(nr, nc)
      const q = maze.dq[dk]
      if (q) {
        // The quick-recall clock belongs to the DOOR, not to the panel that
        // shows it. Camille found the hole in about a week: open a door, copy
        // the sum onto the scratch pad, step back out, work it out at leisure,
        // walk in again and type the answer in two seconds for the bonus.
        //
        // It was not just free points. `fast` also drives the biggest step of
        // the Wizard's Sense climb (SKILL_UP_FAST), so a child who did this
        // would have been pushed up the difficulty ladder on answers she had
        // taken minutes over — the adaptive system's one job is to believe
        // what it measures, and this was feeding it fiction.
        //
        // The fix is to remember when the door was FIRST opened and let the
        // hourglass keep running while she is away. Not "no bonus on a second
        // visit": stepping out for a second and coming straight back is still
        // fast, and should still count. Leaving to think about it is not, and
        // now it reads as what it is — a slow answer, which costs her nothing
        // except the bonus she did not earn.
        if (!maze.openedAt) maze.openedAt = {}
        if (!maze.openedAt[dk]) maze.openedAt[dk] = performance.now()
        setDoorQ(q); setDoorCell({ row: nr, col: nc }); teach('door')
      }
      return
    }

    // The exit gate. Finding the way out early shouldn't let her skip the maths,
    // so the last step is refused until she's banked enough points in this run.
    if (cell === END) {
      const needed = (maze.pointsRequired || 0) - runRef.current.points
      if (needed > 0) {
        sfx.sealed()
        say(`🔒 The way out is sealed —\nearn ${needed} more points to open it`, 3600)
        teach('gate')
        return
      }
    }

    sfx.step()
    // Where she came from. Backing away from a creature means going back the
    // way she came, and by the time the card is on screen the move has already
    // happened — so it has to be remembered here, not reconstructed later.
    cameFrom.current = { row: pos.row, col: pos.col, facing }
    setPos({ row: nr, col: nc, facing })
    revealFrom(maze.seen, maze.grid, nr, nc, fogDepth(profile))

    const k = cellKey(nr, nc)
    if (maze.stones?.[k]) {
      // A stone's entry is what it is WORTH. Older saved mazes stored `true`,
      // which is one.
      const worth = maze.stones[k] === true ? 1 : (maze.stones[k] || 1)
      delete maze.stones[k]
      commit({ ...profile, stones: (profile.stones || 0) + worth })
      const great = worth >= GREAT_RUNE
      if (worth > 1) sfx.greatRune(); else sfx.rune()
      say(great ? `✨ THE GREAT RUNE ✨\n🔮 +${worth} rune stones` : `🔮 +${worth} Rune Stone${worth > 1 ? 's' : ''}`, great ? 2600 : 1500)
      teach('rune')
    }

    // Out. The gate sound runs while the win screen is still arriving, so the
    // stone is already grinding by the time she sees the result.
    if (cell === END) { sfx.exit(); setTimeout(() => finishMaze(), 280); return }

    // Wandering encounters fire on ordinary corridor squares only — never on the
    // exit, and never stacked on top of a door puzzle.
    steps.current += 1
    const enc = creaturesOn(profile) && k !== maze.secret?.shelf && k !== maze.secret?.room
      ? encounterAt(encState.current, steps.current, k) : null
    if (enc) arrive(enc, cellKey(nr, nc))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doorQ, encounter, maze, profile, commit, say, teach, meet, ops, effects])

  /** Something turns up on her square. */
  const arrive = (enc, cell) => {
      encHere.current = { cell, enc, back: cameFrom.current }
      // Show it arriving before the pop-up covers the maze, so the interruption
      // has a visible cause. Movement is already blocked by encPending.
      encPending.current = true
      const start = performance.now()
      // With the creature, not with the card: the sound is the warning, and it
      // is no use arriving after the thing it was warning about.
      sfx.ambush()
      setEffects(e => [...e, { kind: 'ambush', creature: enc.creature, start, dur: AMBUSH_MS }])
      setTimeout(() => {
        encPending.current = false
        setEncounter(enc)
        // What an encounter IS comes first; only once that's known is the
        // creature's clock worth a card of its own. Both are once-only, and
        // `teach` ignores whichever has already been seen.
        if (!seenTip(profileRef.current, 'encounter')) teach('encounter')
        else if (enc.kind === 'duel' && duelIsTimed(meet.diff, meet.profile, ops)) teach('duelTimer')
        setEffects(e => e.filter(x => x.start !== start))
      }, look3d ? AMBUSH_MS + 240 : AMBUSH_MS)
  }
  // In the private copy a button calls the creatures up one after another, so that each can be tried.
  const turnTo = useRef(0)
  const summon = (id, kind) => {
    if (doorQ || encounter || encPending.current || !maze) return
    const n = turnTo.current++, creature = CREATURES.find(c => c.id === id) || CREATURES[[0, 2, 3, 1][n % 4]]
    // she faces down a corridor for it, so that there is room for both
    const free = f => { const [dr, dc] = FACING_DELTA[f], c = maze.grid[pos.row + dr]?.[pos.col + dc]; return c !== undefined && c !== WALL && c !== DOOR && c !== END }, way = [0, 1, 3, 2].map(k => (pos.facing + k) % 4).find(free)
    if (way !== undefined && way !== pos.facing) setPos(p => ({ ...p, facing: way }))
    arrive({ kind: kind || (n % 2 ? 'runes' : 'duel'), creature }, cellKey(pos.row, pos.col))
  }
  if (TRY) {
    window.__try.wear = l => commit({ ...profile, look3d: { ...profile.look3d, ...l } }); window.__try.give = o => commit({ ...profile, ...o }); window.__try.play = playNow; window.__try.summon = summon; window.__stage = () => stageNow
    // Puts her in front of a picture on a wall, or of the book behind the secret bookcase, for the pictures that test this copy.
    window.__try.win = (total, up, runes, won = 64) => { setProfile(p => ({ ...p, totalPoints: total, stones: runes })); setRun(r => ({ ...r, points: won, answered: 14, correct: 13, doors: 9 })); setNewRank(up ?? null); setScreen('win') }
    window.__try.look = what => {
      const g = maze.grid
      if (what === 'secret') { if (!maze.secret) return false; const m = openSecret(maze), [r, c] = maze.secret.shelf.split(',').map(Number), [a, b] = maze.secret.room.split(',').map(Number); setMaze(m); setPos({ row: r * 2 - a, col: c * 2 - b, facing: a > r ? 1 : a < r ? 3 : b > c ? 0 : 2 }); return true }
      for (let r = 1; r < g.length - 1; r++) for (let c = 1; c < g[0].length - 1; c++) if (g[r][c] === PATH) for (let f = 0; f < 4; f++) { const [dr, dc] = FACES[f]; if (g[r + dr][c + dc] === WALL && pieceAt(wingAt(g, r, c), r, c, f) === what) { setPos({ row: r, col: c, facing: [3, 1, 2, 0][f] }); return true } }
      return false
    }
  }

  // The movement pad repeats on hold, so it must not capture `act` from the
  // render where the hold began — the maze can change underneath it.
  const actRef = useRef(act)
  actRef.current = act
  const onAction = useCallback(a => actRef.current(a), [])

  // --- Finish ----------------------------------------------------------------
  const finishMaze = useCallback(() => {
    setProfile(prev => {
      if (!prev) return prev
      const stats = {
        ...prev.stats,
        mazesCleared: (prev.stats?.mazesCleared || 0) + 1,
        // Capped per run. This counts wall-clock from the moment a maze opened,
        // so a tablet left on the maze screen overnight charged the child
        // twenty-four hours of "play": the live data has two wizards with over
        // 1,400 minutes against a couple of hundred answers, which is not a
        // measurement of anything. A maze is minutes; anything past half an
        // hour is a tab nobody was sitting at.
        playMs: (prev.stats?.playMs || 0)
          + Math.min(30 * 60 * 1000, Date.now() - runRef.current.startedAt),
      }
      const next = { ...prev, stats, warm: Math.max(0, (prev.warm || 0) - 1) }
      keep(next)
      if (syncEnabled()) cloudPush(next)
      return next
    })
    setScreen('win')
  }, [])

  // --- Door answered correctly ----------------------------------------------
  const onCorrect = useCallback((ms, usedHint) => {
    const q = doorQ, cell = doorCell
    if (!q || !cell) return

    const rec = recordAnswer(profile, { ...q, hinted: usedHint }, true, ms, perks.swift)
    const earned = roundPts((q.curPts + rec.bonus) * perks.fortune)

    const before = rankFor(profile.totalPoints).rank
    const total = profile.totalPoints + earned
    const after = rankFor(total).rank

    commit({
      ...profile,
      totalPoints: total,
      facts: rec.facts,
      skill: rec.skill,
      opPlays: rec.opPlays,
      plays: rec.plays,
      stats: {
        ...profile.stats,
        doorsOpened: (profile.stats?.doorsOpened || 0) + 1,
        correct: (profile.stats?.correct || 0) + 1,
        hintsUsed: (profile.stats?.hintsUsed || 0) + (usedHint ? 1 : 0),
      },
    })
    sfx.right()
    setTimeout(sfx.door, CAST_MS)
    if (after > before) { setNewRank(after); sfx.rankUp() }

    setRun(r => ({
      ...r,
      points: r.points + earned,
      doors: r.doors + 1,
      answered: r.answered + 1,
      correct: r.correct + (q.wrongs === 0 ? 1 : 0),
      fast: r.fast + (rec.fast ? 1 : 0),
    }))

    setDoorQ(null); setDoorCell(null)
    setFlare(Date.now())
    say(`+${earned}${rec.fast ? ' ⚡QUICK!' : ''}`)

    // Let the door dissolve on screen before the grid actually opens up.
    const start = performance.now() + CAST_MS
    setEffects(e => [...e, { kind: 'dissolve', mapX: cell.col, mapY: cell.row, start, dur: DISSOLVE_MS }])
    setTimeout(() => {
      setMaze(m => {
        if (!m) return m
        const grid = m.grid.map(r => [...r])
        grid[cell.row][cell.col] = PATH
        const dq = { ...m.dq }
        delete dq[cellKey(cell.row, cell.col)]
        revealFrom(m.seen, grid, cell.row, cell.col, fogDepth(profile))
        return { ...m, grid, dq }
      })
      setPos(p => ({ ...p, row: cell.row, col: cell.col }))
      setEffects(e => e.filter(x => x.start !== start))
    }, DISSOLVE_MS + CAST_MS)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doorQ, doorCell, profile, perks, commit, say])

  // --- Door answered wrongly ------------------------------------------------
  const onWrong = useCallback(() => {
    const cell = doorCell
    if (!cell) return
    sfx.again()
    if (doorQ.wrongs + 1 >= 2) setMaze(m => easeMaze(m, profile, cellKey(cell.row, cell.col)))
    setDoorQ(prev => {
      if (!prev) return prev
      // How much a miss costs is a perk — a forgiving form keeps more of it.
      const next = { ...prev, wrongs: prev.wrongs + 1, curPts: roundPts(prev.curPts * perks.mercy) }
      setMaze(m => m ? { ...m, dq: { ...m.dq, [cellKey(cell.row, cell.col)]: next } } : m)
      return next
    })
    setProfile(prev => {
      if (!prev) return prev
      const rec = recordAnswer(prev, doorQ, false, 0, perks.swift)
      const next = {
        ...prev,
        facts: rec.facts,
        skill: rec.skill,
        opPlays: rec.opPlays,
        plays: rec.plays,
        stats: { ...prev.stats, wrong: (prev.stats?.wrong || 0) + 1 },
      }
      keep(next)
      return next
    })
    setRun(r => ({ ...r, answered: r.answered + 1 }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doorCell, doorQ, perks, profile])

  /**
   * Walking away from a door she has been looking at for a while, without an
   * answer, is the other way of being stuck — the quiet one. A quick look and
   * out again is just choosing a different door.
   */
  const stepBack = useCallback(() => {
    if (doorCell) {
      const k = cellKey(doorCell.row, doorCell.col)
      const at = maze?.openedAt?.[k]
      if (at && performance.now() - at > STUCK_MS) setMaze(m => easeMaze(m, profile, k))
    }
    setDoorQ(null); setDoorCell(null)
  }, [doorCell, maze, profile])

  /**
   * An encounter is over. Its answers are real practice, so they go through the
   * same curriculum path as door answers — the adaptive skill and the fact table
   * should not care where a question was asked.
   */
  const endEncounter = useCallback(({ outcome, earned, answers, cost = 0 }) => {
    encPending.current = false
    setEncounter(null)
    if (!profile) return

    // Backed away. The creature keeps the square for a few steps and she goes
    // back where she came from, facing the way she came — no reward, no loss,
    // and nothing recorded, because nothing was asked and nothing was answered.
    if (outcome === 'backed') {
      const here = encHere.current
      holdEncounter(encState.current, steps.current, here?.cell, here?.enc)
      if (here?.back) {
        setPos({ row: here.back.row, col: here.back.col, facing: (here.back.facing + 2) % 4 })
        sfx.turn()
      }
      encHere.current = null
      return
    }
    // Anything else settles it: the corridor is clear from here on.
    releaseEncounter(encState.current)
    encHere.current = null

    let next = profile
    let fastCount = 0
    for (const a of answers || []) {
      const rec = recordAnswer(next, a.q, a.correct, a.ms, perks.swift)
      if (rec.fast) fastCount += 1
      next = { ...next, facts: rec.facts, skill: rec.skill, opPlays: rec.opPlays, plays: rec.plays }
    }

    const reward = outcome === 'won' ? encounterReward(earned, perks) : { points: 0, stone: 0 }
    next = {
      ...next,
      totalPoints: next.totalPoints + reward.points,
      // `cost` is what slipping past charged — zero at novice and zero in the
      // cloak. It is taken here rather than in the card so that the card can
      // never spend runes it does not end up using.
      stones: Math.max(0, (next.stones || 0) + reward.stone - Math.max(0, cost)),
      stats: {
        ...next.stats,
        correct: (next.stats?.correct || 0) + (answers || []).filter(a => a.correct).length,
        wrong: (next.stats?.wrong || 0) + (answers || []).filter(a => !a.correct).length,
        encountersWon: (next.stats?.encountersWon || 0) + (outcome === 'won' ? 1 : 0),
      },
    }

    const before = rankFor(profile.totalPoints).rank
    const after = rankFor(next.totalPoints).rank
    commit(next)
    if (after > before) { setNewRank(after); sfx.rankUp() }

    if (outcome === 'fled' && cost > 0) say(`🔮 −${cost}  ·  slipped past`, 1500)

    if (reward.points > 0) {
      setRun(r => ({
        ...r,
        points: r.points + reward.points,
        answered: r.answered + (answers || []).length,
        correct: r.correct + (answers || []).filter(a => a.correct).length,
        fast: r.fast + fastCount,
      }))
      setFlare(Date.now())
      say(`+${reward.points}${reward.stone ? '  🔮+1' : ''}`, 1700)
    }
  }, [profile, perks, commit, say])

  const spendStone = useCallback(() => {
    commit({ ...profile, stones: Math.max(0, (profile.stones || 0) - 1) })
  }, [profile, commit])

  const equip = useCallback(id => commit({ ...profile, equippedSkin: id }), [profile, commit])

  /**
   * Buy a form she passed over, with rune stones. The price and the three gates
   * are re-checked here rather than trusted from the button, so a stale render
   * can't hand out a free form or overdraw the runes.
   */
  const buy = useCallback(id => {
    const form = formById(id)
    const b = buyState(profile, form)
    if (!b.can) return
    commit({
      ...profile,
      stones: (profile.stones || 0) - b.cost,
      bought: [...(profile.bought || []), id],
      equippedSkin: id,
    })
    sfx.buy()
    syncUp()
  }, [profile, commit, syncUp])

  /**
   * Buy a curio from the shop, and put it on straight away.
   *
   * Re-priced here rather than trusted from the button, exactly like buying a
   * robe: a stale render must not be able to hand out a free wand.
   */
  const buyTrinket = useCallback((id, opts = {}) => {
    const tr = trinketById(id)
    if (!tr) return
    // Re-priced here rather than trusted from the button, exactly like a robe —
    // and for a collectible the price depends on WHICH way she bought it, so
    // that has to come across too. A card that says "surprise me" and a server
    // that charges the full price is a bug a child would notice and could not
    // explain.
    const b = buyTrinketState(profile, tr, !opts.rolled)
    if (!b.can) return
    // Guard the exact kind, not just the curio: `ownsTrinket(p, 'owl')` is true
    // once she has any owl, and she is allowed to collect the rest.
    if (variantKey(id) && (profile.trinkets || []).includes(id)) return
    commit({
      ...profile,
      stones: (profile.stones || 0) - b.cost,
      trinkets: [...(profile.trinkets || []), id],
      wearing: wearList(profile, id, true),
    })
    sfx.buy()
    syncUp()
  }, [profile, commit, syncUp])

  /** Put one on or take it off. Anything she owns can be worn with anything else. */
  const wearTrinket = useCallback((id, on) => {
    if (on && !(profile.trinkets || []).includes(id) && !ownsTrinket(profile, id)) return
    // `wearList` takes off anything of the same kind first: two owls share one
    // perch, and wearing a snowy over a barn drew both in the same place.
    commit({ ...profile, wearing: wearList(profile, id, on) })
  }, [profile, commit])

  /**
   * Make a recovery card, or replace the one she has.
   *
   * The words are generated here and shown whatever the network does: a card
   * that exists only on this device is worth more than no card, and the next
   * successful sync attaches it. `recoveryAt` is only set when the cloud has
   * actually accepted it, so the castle keeps offering to set one up until it
   * really is recoverable from another device — which is the entire point.
   */
  const makeWords = useCallback(async () => {
    if (!profile || wordsBusy) return
    setWordsBusy(true)
    const phrase = freshPhrase()
    const text = phrase.join(' ')
    const ok = syncEnabled() ? await setRecovery(profile.name, profile.passcode, text) : false
    commit({ ...profile, phrase: text, recoveryAt: ok ? Date.now() : null })
    setWordsBusy(false)
    setWords({ phrase, cloud: ok })
  }, [profile, wordsBusy, commit])

  /**
   * Show the card she already has, or make her first one.
   *
   * The third case is the one worth spelling out: a wizard who was RECOVERED
   * onto this device has `recoveryAt` from the cloud but no `phrase`, because
   * the words are deliberately never synced. Treating that as "no card" would
   * quietly mint new words and kill the card in the drawer — the exact thing a
   * grown-up tapping "Recovery words" is trying to avoid. So it says so instead,
   * and makes replacing them a decision rather than a side effect.
   */
  const openWords = useCallback(() => {
    sfx.page()
    if (profile?.phrase) setWords({ phrase: profile.phrase.split(' '), cloud: !!profile.recoveryAt })
    else if (profile?.recoveryAt) setWords({ elsewhere: true })
    else makeWords()
  }, [profile, makeWords])

  const saveWizard = useCallback(id => {
    const wiz = wizardById(id)
    // On a FIRST pick she gets the colouring she was just looking at, so the
    // castle shows her the wizard she actually chose rather than that face in
    // somebody else's hair. Changing face later leaves her own colours alone.
    const appearance = profile.wizard
      ? profile.appearance
      : { ...profile.appearance, skin: wiz.skin, hairColor: wiz.hair, eyeColor: wiz.eye }
    commit({ ...profile, wizard: id, appearance })
    // A brand new wizard goes straight on to the rest of her look — skin, hair,
    // colour, beard — rather than being handed one of six and marched off to
    // the nests. Everything about her, decided in one sitting.
    // Coming back to change face later just returns to the castle.
    setScreen(profile.wizard ? 'hub' : 'look')
  }, [profile, commit])

  const saveNest = useCallback(id => {
    // Choosing a nest for the FIRST time leads into the rest of the arrival:
    // what she wants to practise, and then the ceremony that measures it.
    // Changing nests later is just changing nests.
    const arriving = !hasNest(profile) && !profile.attuned
    commit({ ...profile, nest: id })
    setScreen(arriving ? 'practice' : 'hub')
  }, [profile, commit])

  /**
   * She has said what she wants to practise. Save it, and take her measure at
   * exactly that — the ceremony does not ask again, because she has just been
   * asked, and two screens in a row wanting the same answer reads as a bug.
   */
  const savePractice = useCallback(list => {
    commit({ ...profile, settings: { ...profile.settings, ops: list } })
    setAttuneOps(list)
    setAskedOps(true)
    setScreen('attune')
  }, [profile, commit])

  const saveLook = useCallback(look => {
    commit({ ...profile, appearance: look })
    setScreen('hub')
  }, [profile, commit])


  const choose = useCallback(id => {
    const rank = pending[0]
    commit({
      ...profile,
      chosen: { ...(profile.chosen || {}), [rank]: id },
      equippedSkin: id,
    })
    setNewRank(null)
    setScreen('hub')
  }, [pending, profile, commit])

  /**
   * Go somewhere, audibly. Every move between the castle and a panel goes
   * through here so the click is acknowledged — a tap that changes the whole
   * screen and makes no sound is the thing that made the app feel half-muted
   * even once sound was working.
   */
  const go = useCallback(s => { sfx.page(); setScreen(s) }, [])

  const toggleSound = useCallback(() => {
    const on = profile.settings?.sound === false
    commit({ ...profile, settings: { ...profile.settings, sound: on } })
    if (on) {
      // A tap on this button IS a user gesture, so it is also the best
      // chance in the app to unlock audio that never woke up. Try.
      sfx.wakeSound()
      sfx.soundEnabled(true)
      setTimeout(() => { setAudioReady(sfx.soundReady()); sfx.rune() }, 80)
    }
  }, [profile, commit])

  /** Back from the builder. A wizard who is new also gets the nearest flat one, and goes on to her nest. */
  const built = (look, purse) => {
    commit({ ...profile, ...(look ? { ...purse, look3d: look } : {}), ...(profile.wizard ? {} : oldFromLook(look || profile.look3d)) })
    setBuilding(false)
  }

  // --- Shell -----------------------------------------------------------------
  const form = profile ? formById(profile.equippedSkin || STARTER) : null
  const doorsLeft = maze ? Object.values(maze.dq).filter(q => !q.secret).length : 0

  return (
    <div style={{
      minHeight: '100vh', background: C.bg, display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', fontFamily: sans,
      position: 'relative', overflow: 'hidden', padding: 10,
    }}>
      <style>{CSS}</style>
      <StarField />

      {/* Over the top of whatever she lands on, because a gift that tips her
          into a new rank sends her to the robe choice, not the hub. */}
      <WelcomeBack profile={profile} gift={welcome} onSeen={() => setWelcome(null)} />

      {/* The card itself, over whatever is underneath. */}
      {words && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 85, display: 'grid', placeItems: 'center',
          background: 'rgba(8,6,24,0.82)', backdropFilter: 'blur(4px)', padding: 14, overflowY: 'auto',
        }}>
          <div style={{ width: '100%', maxWidth: 360 }}>
            {words.elsewhere ? (
              <div style={panel({ padding: '20px 18px', textAlign: 'center' })}>
                <div style={{ fontSize: 34, lineHeight: 1 }}>🗝️</div>
                <div style={{ color: C.gold, fontFamily: serif, fontSize: 18, fontWeight: 900, marginTop: 8 }}>
                  This wizard has recovery words
                </div>
                <p style={{ color: C.dim, fontSize: 12.5, lineHeight: 1.6, margin: '9px 0 14px' }}>
                  They are not kept on this device — only on the one where they
                  were made, and on the card a grown-up wrote them on. That is
                  on purpose: the castle never sends them anywhere.
                </p>
                <button className="bh" onClick={() => setWords(null)}
                  style={btn('gold', { width: '100%', fontSize: 15, minHeight: 46 })}>Got it</button>
                <button className="bh" onClick={makeWords} disabled={wordsBusy}
                  style={{ marginTop: 11, background: 'none', border: 'none', color: C.faint,
                    fontSize: 11.5, cursor: 'pointer', textDecoration: 'underline' }}>
                  {wordsBusy ? 'making…' : 'the card is lost — make new words'}
                </button>
              </div>
            ) : (
            <ShowWords
              words={words.phrase}
              title={words.cloud ? 'Your recovery words' : 'Your recovery words (on this device)'}
              onDone={() => setWords(null)}
            />)}
            {!words.cloud && !words.elsewhere && (
              <p style={{ color: C.amber, fontSize: 11, textAlign: 'center', marginTop: 10, lineHeight: 1.5 }}>
                The castle could not reach the cloud, so these work on this
                device only for now. Open the castle again when you are online
                and they will be stored properly.
              </p>
            )}
            {profile?.phrase && !words.elsewhere && (
              <button className="bh" onClick={makeWords} disabled={wordsBusy}
                style={{ display: 'block', margin: '10px auto 0', background: 'none', border: 'none',
                  color: C.faint, fontSize: 11.5, cursor: 'pointer', textDecoration: 'underline' }}>
                {wordsBusy ? 'making…' : 'make new words (the old ones stop working)'}
              </button>
            )}
          </div>
        </div>
      )}


      {screen === 'login' && (D3 ? <Gate onEnter={enter} /> : <Login onEnter={enter} />)}

      {screen === 'pick' && profile && pending.length > 0 && (
        <SkinChoice
          rank={pending[0]} profile={profile} appearance={profile.appearance} onChoose={choose}
          points={profile.totalPoints} owed={pending.length}
          fresh={newRank === pending[0]}
        />
      )}

      {screen === 'hub' && profile && look3d && (
        <Castle
          key={profile.name + (profile.id || '') + door} profile={profile} everyone={TRY ? players() : []} ops={ops} diff={diff} asleep={building} audioReady={audioReady}
          start={arrived.current || !TRY ? pending.length ? 'powers' : 'hall' : players().length > 1 ? 'gate' : 'hall'}
          onSave={commit}
          onEnter={id => { arrived.current = true; const p = players().find(q => q.id === id); sfx.page(); if (p.id === profile.id) { setDoor(door + 1) } enter(p) }}
          onNew={name => { arrived.current = true; enter(newPlayer(name)); setBuilding(true) }}
          onSample={TRY ? { names: SAMPLES.map(s => s.name), go: i => { arrived.current = true; sfx.page(); enter(samplePlayer(i)) } } : null}
          onSwitch={TRY ? null : () => { syncUp(); sfx.page(); setProfile(null); setScreen('login') }}
          onStart={() => { arrived.current = true; startGame() }} onLook={() => { arrived.current = true; sfx.page(); setBuilding(true) }}
          onReport={() => go('report')} onDaily={worn(profile, 'daily') ? () => go('daily') : null}
          onWords={TRY ? null : openWords}
          onAttune={() => { arrived.current = true; setAttuneOps(null); setAskedOps(false); go('attune') }}
          onToggleOp={toggleOp} onSetDiff={setDiff}
          onToggleCreatures={() => commit({ ...profile, settings: { ...profile.settings, creatures: !creaturesOn(profile) } })}
          onToggleSound={toggleSound}
        />
      )}
      {screen === 'hub' && profile?.moved3d && look3d && !welcome && !building && !profile.seen?.moved3d && (
        <Moved profile={profile}
          onSeen={() => { sfx.page(); commit({ ...profile, seen: { ...profile.seen, moved3d: true } }) }}
          onChange={() => { sfx.page(); commit({ ...profile, seen: { ...profile.seen, moved3d: true } }); setBuilding(true) }} />
      )}
      {screen === 'hub' && profile && !D3 && !pending.length && (
        <Hub
          profile={profile} ops={ops} diff={diff} pendingPicks={pending.length}
          onToggleOp={toggleOp} onSetDiff={setDiff}
          onStart={startGame}
          onWardrobe={() => { go('wardrobe'); teach('wardrobe') }}
          onShop={() => { shopFrom.current = 'hub'; go('shop') }}
          onReport={() => go('report')}
          onToggleSound={toggleSound}
          onToggleCreatures={() => commit({ ...profile, settings: { ...profile.settings, creatures: !creaturesOn(profile) } })}
          audioReady={audioReady}
          onLook={() => go('look')}
          onNest={() => go('nest')}
          onAttune={() => { setAttuneOps(null); setAskedOps(false); go('attune') }}
          onLogout={() => { setProfile(null); setScreen('login') }}
          onWords={openWords}
          onDaily={worn(profile, 'daily') ? () => go('daily') : null}
        />
      )}

      {screen === 'game' && maze && profile && (
        <GameView
          maze={maze} pos={pos} form={form} profile={profile}
          runPoints={run.points} total={profile.totalPoints} stones={profile.stones || 0}
          doorsLeft={doorsLeft} effects={effects} gateMet={gateMet}
          showCompass={profile.settings?.showCompass}
          paused={!!doorQ || !!encounter || building}
          onAction={onAction} look3d={look3d} onSummon={TRY ? () => summon() : null}
          foeHere={!!encounter || encPending.current || !!(encState.current?.hold && steps.current < encState.current.hold.until)}
          battle={look3d && encounter && <Battle
            kind={encounter.kind} creature={encounter.creature}
            ops={ops} diff={meet.diff} profile={meet.profile} onDone={endEncounter} />}
          onExit={() => go('hub')}
        />
      )}

      {screen === 'win' && profile && look3d && (
        <Win3d profile={profile} run={run} newRank={newRank} look={look3d}
          owed={pending.length} onAgain={startGame} onCastle={() => go('hub')} />
      )}
      {screen === 'win' && profile && !look3d && (
        <WinScreen
          profile={profile} run={run} newRank={newRank} form={form}
          onAgain={pending.length ? () => setScreen('pick') : startGame}
          onCastle={() => go('hub')}
        />
      )}

      {screen === 'wardrobe' && profile && (
        <Wardrobe profile={profile} onEquip={equip} onBuy={buy}
          onShop={() => { shopFrom.current = 'wardrobe'; go('shop') }}
          onClose={() => go('hub')} />
      )}

      {screen === 'shop' && profile && (
        <Shop profile={profile} onBuy={buyTrinket} onWear={wearTrinket}
          from={shopFrom.current}
          onClose={() => go(shopFrom.current)} />
      )}
      {screen === 'daily' && profile && (
        <Daily profile={profile} onClose={() => go('hub')} />
      )}
      {screen === 'report' && profile && (
        <ParentReport profile={profile} onClose={() => go('hub')} />
      )}
      {screen === 'nest' && profile && (
        <NestPicker
          current={profile.nest}
          onChoose={saveNest}
          onClose={hasNest(profile) ? () => go('hub') : null}
        />
      )}
      {screen === 'wizard' && profile && (
        <WizardPicker
          profile={profile} form={form}
          onChoose={saveWizard}
          onClose={profile.wizard ? () => go('hub') : null}
        />
      )}
      {screen === 'tuning' && profile && attuneOps && (
        <TuningOffer
          ops={attuneOps}
          onTune={() => { setAskedOps(true); afterAttune.current = 'maze'; setScreen('attune') }}
          onSkip={() => { setAttuneOps(null); playNow() }}
        />
      )}

      {screen === 'practice' && profile && (
        <PracticePicker profile={profile} initial={[...ops]} onDone={savePractice} />
      )}

      {screen === 'attune' && profile && (
        <Attunement
          profile={profile} ops={attuneOps || ops} form={form}
          chooser={!askedOps}
          onDone={commit}
          onCancel={() => {
            const next = afterAttune.current
            afterAttune.current = 'hub'
            setAttuneOps(null); setAskedOps(false)
            if (next === 'maze') playNow(); else setScreen('hub')
          }}
        />
      )}
      {screen === 'look' && profile && (
        <LookPicker
          profile={profile}
          onSave={saveLook}
          onClose={() => go('hub')}
          onNest={look => { if (look) commit({ ...profile, appearance: look }); setScreen('nest') }}
          onWizard={look => { if (look) commit({ ...profile, appearance: look }); setScreen('wizard') }}
        />
      )}

      {encounter && profile && !look3d && (
        <Encounter
          kind={encounter.kind} creature={encounter.creature}
          ops={ops} diff={meet.diff} profile={meet.profile} form={form}
          appearance={profile.appearance}
          onDone={endEncounter}
        />
      )}

      {doorQ && profile && (
        <MathDoor
          // Keyed by the door, so a new puzzle can never inherit a half-typed
          // answer from the last one, whatever React decides to reuse.
          key={doorCell ? `${doorCell.row},${doorCell.col}` : 'door'}
          q={doorQ} stones={profile.stones || 0}
          swiftMs={perks.swift}
          since={doorCell ? maze?.openedAt?.[cellKey(doorCell.row, doorCell.col)] : undefined}
          bigKeypad={profile.settings?.bigKeypad}
          onCorrect={onCorrect}
          onWrong={onWrong}
          onSpendStone={spendStone}
          onStepBack={stepBack}
        />
      )}

      {building && <TryBuilder look={look3d} profile={profile} onDone={built} />}
      {flare > 0 && <div key={flare} className="flare" />}
      {tip && <Coach id={tip} onClose={learned} />}

      {popup && screen === 'game' && (
        <div key={popup.k} className={popup.long ? 'popLong' : 'pop'} style={{
          position: 'fixed', left: '50%', top: '42%', transform: 'translateX(-50%)',
          zIndex: 70, color: C.goldHi, fontFamily: serif, fontWeight: 900,
          fontSize: popup.long ? 21 : 28, lineHeight: 1.35, textAlign: 'center',
          textShadow: `0 0 22px ${C.gold}`,
          whiteSpace: 'pre-line', maxWidth: '86vw',
          background: popup.long ? 'rgba(8,6,28,.78)' : 'none',
          borderRadius: popup.long ? 14 : 0,
          padding: popup.long ? '10px 16px' : 0,
          border: popup.long ? `1.5px solid ${C.gold}66` : 'none',
        }}>{popup.text}</div>
      )}
    </div>
  )
}
