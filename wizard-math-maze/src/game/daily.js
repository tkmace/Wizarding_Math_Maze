// --- The Magician's Daily -----------------------------------------------------
//
// Camille asked for "a magician's daily, which is basically a newspaper, except
// it's magical". So: a single sheet of castle news, a new edition every day,
// written about her.
//
// The one rule applies here more sharply than anywhere else in the game, and it
// is easy to get wrong, because a newspaper written from a child's own play is
// one careless sentence away from being a report card with a serif font on it.
// So:
//
//   Every item is news about the CASTLE, never a measurement of the reader.
//
// "THE EAST STAIR WAS WALKED ELEVEN TIMES BEFORE BREAKFAST" is a fact about a
// stair. "YOU ANSWERED 61% CORRECTLY" is a fact about her, and does not belong
// in here however cheerfully it is phrased. Nothing in this file counts wrong
// answers, compares two days, or says that anything is improving or isn't —
// that last one matters most, because "GETTING BETTER!" quietly tells a child
// on a bad week that the paper noticed.
//
// What it may use: how much has happened, what she owns, where she has been.
// Volume and belongings, not accuracy.
//
// Pure: no React, no DOM, no clock of its own — the date comes in as an
// argument so `dailytest.mjs` can print a year of editions and read them.

/** The paper began the day the game did, more or less. */
const FIRST_EDITION = Date.UTC(2026, 0, 1)

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December']
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/**
 * The local calendar day, as a string, in the reader's own timezone.
 *
 * Deliberately NOT an ISO timestamp: an edition has to change at midnight where
 * the child is, and UTC would hand a west-coast seven-year-old tomorrow's
 * paper at four in the afternoon.
 */
export function editionDay(date = new Date()) {
  const p = n => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`
}

/** Which edition a given day is — No. 1 was the first of January 2026. */
export function editionNo(day) {
  return Math.max(1, Math.floor((new Date(`${day}T12:00:00Z`) - FIRST_EDITION) / 86400000) + 1)
}

/** A small deterministic generator, seeded by a string. */
function seeded(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return () => {
    h += 0x6d2b79f5
    let t = h
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = (rand, list) => list[Math.floor(rand() * list.length) % list.length]

/** Everything the headlines are allowed to know. */
function factsFor(profile) {
  const st = profile?.stats || {}
  const owned = profile?.trinkets || []
  const worn = profile?.wearing || []
  const base = id => owned.some(t => String(t).split(':')[0] === id)
  const owls = owned.filter(t => String(t).startsWith('owl:')).map(t => t.split(':')[1])
  return {
    name: profile?.name || 'The Wizard',
    mazes: Math.max(0, st.mazesCleared || 0),
    doors: Math.max(0, st.doorsOpened || 0),
    duels: Math.max(0, st.encountersWon || 0),
    runes: Math.max(0, profile?.stones || 0),
    points: Math.max(0, profile?.totalPoints || 0),
    curios: owned.length,
    wearing: worn.length,
    owls,
    hasCat: base('cat'), hasRat: base('rat'), hasToad: base('toad'),
    hasOwl: owls.length > 0, hasCauldron: base('cauldron'),
    hasCloak: base('cloak'), hasMap: base('magicmap'), hasHat: base('witchhat'),
  }
}

// Each entry is { when, text }. `when` decides whether the item is TRUE of this
// reader at all — a paper that reports on her owl when she has no owl is a
// paper she stops believing on the second day.
const LEADS = [
  { when: f => f.mazes >= 1, text: f => `THE EAST STAIR WALKED ${f.mazes === 1 ? 'ONCE' : f.mazes + ' TIMES'} AND STILL STANDING` },
  { when: f => f.doors >= 4, text: f => `${f.doors} DOORS OPENED; CASTLE LOCKSMITH ASKS FOR A QUIET WEEK` },
  { when: f => f.duels >= 1, text: f => `SOMETHING IN THE WEST CORRIDOR HAS GONE VERY QUIET` },
  { when: f => f.runes >= 30, text: f => `RUNE SHORTAGE REPORTED; ${f.runes} OF THEM FOUND IN ONE POCKET` },
  { when: f => f.hasOwl, text: f => `OWL SEEN OVER THE NORTH TOWER, DECLINES TO COMMENT` },
  { when: f => f.hasCat, text: () => `CAT ASLEEP ON THE STAIRS. NOBODY HAS DARED MOVE IT` },
  { when: f => f.hasToad, text: () => `TOAD DISAPPROVES OF THE WEATHER, AGAIN` },
  { when: f => f.hasRat, text: () => `RAT ELECTED TO CASTLE COUNCIL; SPEECH LASTED NINE HOURS` },
  { when: f => f.hasCauldron, text: () => `SOUP IN THE GREAT HALL GLOWING AGAIN. KITCHEN BLAMES THE SOUP` },
  { when: f => f.hasCloak, text: () => `NOTHING AT ALL SEEN IN THE LONG GALLERY. EXPERTS BAFFLED` },
  { when: f => f.hasHat, text: () => `HAT FOUND TO BE OLDER THAN THE CASTLE. CASTLE OFFENDED` },
  { when: f => f.curios >= 5, text: f => `${f.name.toUpperCase()}'S SHELF NOW HOLDS ${f.curios} CURIOS` },
  { when: () => true, text: () => `CASTLE STILL THERE THIS MORNING, SURVEYORS CONFIRM` },
  { when: () => true, text: () => `MOON OVER THE SOUTH WALL LOOKED SLIGHTLY SMUG` },
  { when: () => true, text: f => `${f.name.toUpperCase()} EXPECTED IN THE MAZES TODAY` },
]

const ITEMS = [
  { when: f => f.doors >= 1, text: f => `The doors report ${f.doors === 1 ? 'one visitor' : f.doors + ' visitors'} so far. They would like it known that they are doors, and that this is a great deal of visiting.` },
  { when: f => f.mazes >= 3, text: () => `The maze has been rearranging itself again. It says this is a hobby and not a provocation.` },
  { when: f => f.duels >= 2, text: () => `Three creatures were interviewed about recent events. All three said they had been about to leave anyway.` },
  { when: f => f.hasMap, text: () => `A map in circulation is said to show further than maps are supposed to. The Cartographers' Guild has issued a strongly worded fog.` },
  { when: f => f.hasOwl && f.owls.length > 1, text: f => `${f.owls.length} owls were counted on the battlements. The owls counted ${f.owls.length} of us.` },
  { when: f => f.hasCauldron, text: () => `The kitchen asks that cauldrons be left to cool before being carried through the library.` },
  { when: f => f.runes >= 10, text: () => `Rune stones continue to turn up in corridors. Nobody will admit to dropping them.` },
  { when: f => f.wearing >= 3, text: () => `Fashion notes: layering is in. The castle ghost, who has worn the same sheet for four hundred years, says it was always in.` },
  { when: () => true, text: () => `The torches on the second floor went out at dusk and lit themselves again, as is their custom.` },
  { when: () => true, text: () => `A number was found on the stairs. If it is yours, it is at the porter's lodge, sulking.` },
  { when: () => true, text: () => `The library's seven-shelf has been reorganised by someone with very firm views about sevens.` },
  { when: () => true, text: () => `Builders report the walls are a hand's width further apart than last month. The walls deny this.` },
]

const WEATHER = [
  'Fog in the lower corridors, lifting by the third turning.',
  'Clear overhead. Stars unusually well behaved.',
  'A light drizzle of sparks near the forge. Bring a hat.',
  'Still and cold. The suits of armour are keeping to themselves.',
  'Wind from the east, carrying a faint smell of chalk.',
  'Mild, with a chance of owls.',
  'Overcast, with one determined shaft of gold through the west window.',
  'Warm for the season. The gargoyles have come down for a stretch.',
]

const NOTICES = [
  'Lost: one glove, left-handed, slightly enchanted. Answers to nothing.',
  'Found: a key that fits no door in the castle. Enquiries to the porter.',
  'Wanted: someone tall, for reaching. Apply at the kitchens.',
  'The stairs on the north side will be counting themselves again on Thursday.',
  'Please do not feed the maze.',
  'The east tower is closed for repainting. It was not asked.',
  'Choir practice cancelled; the hall is still echoing from last week.',
  'Reminder: the shortcut is not a shortcut.',
]

/**
 * Today's edition.
 *
 * Deterministic in (reader, day): the same child opening the paper twice before
 * lunch gets the same paper, and tomorrow she gets a different one. That is the
 * whole trick, and it is why nothing in here reads the clock itself.
 */
export function edition(profile, date = new Date()) {
  const day = editionDay(date)
  const f = factsFor(profile)
  const rand = seeded(`${f.name}|${day}`)
  const no = editionNo(day)

  /**
   * Choose `n` items, never repeating yesterday's paper.
   *
   * The obvious way to avoid a repeat is to work out what yesterday printed
   * and exclude it — and it does not work, because yesterday's paper was
   * itself avoiding the day before, so the thing you compute is not the thing
   * she read. (It was built that way first; it cut repeats from about one
   * morning in ten to about one in ten.)
   *
   * This is the closed-form version: odd-numbered editions draw from the
   * odd-indexed half of the pool and even ones from the even half. The two
   * halves are disjoint, so two consecutive papers CANNOT share an item, and
   * no edition needs to know anything about any other edition. The cost is
   * that each day sees half the pool, which is why the pools are long.
   */
  const choose = (pool, n = 1) => {
    const live = pool.filter(e => e.when(f)).map(e => e.text(f))
    const half = live.filter((_, i) => i % 2 === no % 2)
    const from = half.length >= n ? half : live
    const out = []
    const used = new Set()
    let guard = 0
    while (out.length < n && used.size < from.length && guard++ < 80) {
      const i = Math.floor(rand() * from.length) % from.length
      if (used.has(i)) continue
      used.add(i)
      out.push(from[i])
    }
    return out
  }

  return {
    day,
    no,
    dateLabel: `${DAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`,
    lead: choose(LEADS, 1)[0],
    items: choose(ITEMS, 3),
    weather: pick(rand, WEATHER),
    notice: pick(rand, NOTICES),
  }
}
