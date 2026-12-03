// --- Trinkets: what rune stones are for ---------------------------------------
// Rune stones had exactly one use — a hint at a door — and a robe she had
// passed over, which costs twenty of them and takes several sittings. So a
// child who does not want a hint has nothing to spend anything on, and picking
// up a stone means nothing.
//
// Trinkets are the small end of that ladder. The first one costs about a
// maze's worth, the last one about five, and every one of them is VISIBLE: it
// is drawn over whatever robe she is wearing, on every screen that shows her.
// That is the whole point — a thing you can see is worth saving for, and a
// number in a corner is not.
//
// THE RULE, stated precisely, because it was once "deliberately not perks" and
// that was too blunt to survive contact with the shop's second shelf:
//
//   Nothing in this shop makes the MATHS easier or the POINTS bigger.
//
// Looking different is always fine. Navigation and interruption are fair game —
// a wider fog of war or a quieter way past a creature changes how a maze feels
// to walk, not how hard a sum is to answer. A hint-giver, a points multiplier,
// an easier tier or a longer quick-recall window would all fail the rule and
// none of them belong here, whatever they were called.
//
// The reason the rule exists at all: the moment the shop can buy an advantage
// at the maths, the child who needs the advantage is the one who cannot afford
// it, because runes come from answering questions.
//
// Each one occupies its own place on the figure, so any combination can be worn
// at once without two of them landing in the same spot. See the map at the top
// of engine/trinkets.js.

const CATALOGUE = [
  {
    id: 'pendant',
    name: 'Moonstone Pendant',
    blurb: 'A pale stone on a cord, cool to the touch',
    emoji: '📿',
    cost: 8,
    slot: 'throat',
    cardFrame: { rFrac: 0.34, cyFrac: -0.10 },
  },
  {
    id: 'circlet',
    name: 'Emberglass Circlet',
    blurb: 'A thin band across the brow, with one warm stone',
    emoji: '👑',
    cost: 14,
    slot: 'brow',
    cardFrame: { rFrac: 0.46, cyFrac: 0.70 },
  },
  {
    id: 'spectacles',
    name: 'Owl-Eye Spectacles',
    blurb: 'For reading the small print on old spells',
    emoji: '👓',
    cost: 20,
    slot: 'eyes',
    cardFrame: { rFrac: 0.48, cyFrac: 0.50 },
  },
  {
    id: 'moth',
    name: 'Spirit Moth',
    blurb: 'It follows you. Nobody knows why',
    emoji: '🦋',
    cost: 30,
    slot: 'air-left',
  },
  {
    id: 'crystal',
    name: 'Seeing Crystal',
    blurb: 'Turns slowly in the air beside your shoulder',
    emoji: '💎',
    cost: 42,
    slot: 'air-right',
  },
  {
    id: 'wand',
    name: 'Starwood Wand',
    blurb: 'Cut from a tree that was struck twice',
    emoji: '🪄',
    cost: 60,
    slot: 'hand-left',
  },

  // --- Camille's shelf -------------------------------------------------------
  // Asked for by the player who had bought everything above and still had
  // ninety-eight runes in her pocket, which is the clearest possible signal
  // that a shop has run out. Priced to be several weeks of play end to end: a
  // maze pays about eleven runes, so the hat is two mazes and the cat is six.
  {
    id: 'witchhat',
    name: 'Witch\u2019s Hat',
    blurb: 'Tall, bent, and older than the castle',
    emoji: '\ud83e\uddd9',
    cost: 25,
    slot: 'hat',
    // The one trinket that REPLACES something rather than adding to it: while
    // it is worn, the form's own hat stands down. Two hats is not a look.
    replaces: 'hat',
  },
  {
    id: 'rat',
    name: 'Pocket Rat',
    blurb: 'Rides on your shoulder. Opinions on everything',
    emoji: '\ud83d\udc00',
    cost: 35,
    slot: 'shoulder-right',
  },
  {
    id: 'toad',
    name: 'Grumpy Toad',
    blurb: 'Squats on your shoulder. Disapproves of the weather',
    emoji: '\ud83d\udc38',
    cost: 45,
    // He used to be held in both hands, which put him under her chin and made
    // him read as floating. He rides outboard of the rat on the same shoulder;
    // worn together they crowd, which looks like two creatures on one shoulder
    // and not like a bug.
    slot: 'shoulder-right-far',
  },
  {
    id: 'cat',
    name: 'Shadow Cat',
    blurb: 'Draped over one shoulder, entirely unbothered',
    emoji: '\ud83d\udc08',
    cost: 60,
    slot: 'shoulder-left',
  },
  {
    id: 'owl',
    name: 'An Owl',
    blurb: 'Three of them answer the call. One will come',
    emoji: '\ud83e\udd89',
    cost: 80,
    slot: 'aloft',
    // The first collectible. Pick the owl you want at full price, or let the
    // castle send one for less — and the castle only ever sends one you have
    // not got, so the cheaper way can never waste her runes.
    variants: [
      { key: 'screech', name: 'Screech Owl', blurb: 'Small, rufous, and far louder than its size' },
      { key: 'snowy', name: 'Snowy Owl', blurb: 'White as a frost morning, and about as talkative' },
      { key: 'barn', name: 'Barn Owl', blurb: 'A heart-shaped face that misses nothing' },
    ],
  },
  {
    id: 'earrings',
    name: 'Earrings',
    blurb: 'Six pairs hang in the case. Collect them as you like',
    emoji: '\ud83d\udc8e',
    cost: 110,
    slot: 'ear-lobe',
    // The tightest crop in the shop: a hoop is a tenth of a head radius
    // across, so at 84px the whole figure renders it as three grey pixels.
    cardFrame: { rFrac: 0.42, cyFrac: 0.37 },
    // Four hang from the lobe and two climb the upper ear, and those are
    // different places — so one of each can be worn at once. Collect all six
    // and you can mix the two you like.
    variants: [
      { key: 'hoops', name: 'Gold Hoops', blurb: 'Plain, round, and never out of fashion' },
      { key: 'stars', name: 'Falling Stars', blurb: 'One small star on each, still dropping' },
      { key: 'moons', name: 'Crescent Moons', blurb: 'Waxing on the left, waning on the right' },
      { key: 'feathers', name: 'Owl Feathers', blurb: 'Moulted, found, and kept' },
      { key: 'cuff', name: 'Silver Ear Cuff', blurb: 'Climbs the upper ear. No piercing required', slot: 'ear-helix' },
      { key: 'studs', name: 'Three Little Studs', blurb: 'Up the edge of the ear, smallest at the top', slot: 'ear-helix' },
    ],
  },
  {
    id: 'cauldron',
    name: 'Little Cauldron',
    blurb: 'Black iron, always on the boil, carried everywhere',
    emoji: '\ud83e\uddea',
    cost: 130,
    // Carried at her front in both hands. This is the slot the toad vacated
    // when he moved to the shoulder, and it is the only place on the figure
    // where a pot can sit without landing on a creature.
    slot: 'hands',
    // It stands on the ground in front of her, and the standard head-and-
    // shoulders crop cuts it off a finger's width below the rim — a hundred
    // and thirty runes for a green sliver. So it carries its own framing, and
    // any portrait showing her steps back while she has it. See `framingFor`.
    cardFrame: { rFrac: 0.21, cyFrac: 0.33 },
    wornFrame: { rFrac: 0.21, cyFrac: 0.33 },
  },

  // --- The top shelf ---------------------------------------------------------
  // The three Camille asked for "for even more gems". These are the first
  // curios that DO something, which is why the rule at the top of this file had
  // to be written out properly before any of them could be built. None of them
  // touches a question, a tier or a point; they change how a maze is walked.
  {
    id: 'daily',
    name: 'The Magician\u2019s Daily',
    blurb: 'A newspaper that prints itself. New edition every day',
    emoji: '\ud83d\udcf0',
    cost: 155,
    slot: 'hand-right',
    wornFrame: { rFrac: 0.235, cyFrac: 0.42 },
  },
  {
    id: 'magicmap',
    name: 'Magic Map',
    blurb: 'The fog pulls back further around you',
    emoji: '\ud83d\uddfa\ufe0f',
    cost: 190,
    slot: 'air-low-left',
    wornFrame: { rFrac: 0.235, cyFrac: 0.42 },
  },
  {
    id: 'cloak',
    name: 'Invisibility Cloak',
    blurb: 'Slip past anything that pops up, at any level, for nothing',
    emoji: '\ud83e\udde5',
    cost: 240,
    slot: 'shoulders',
    // The mantle hangs below the standard crop, same as the cauldron: without
    // this the most expensive curio in the shop is a blue line across the
    // bottom of her picture.
    wornFrame: { rFrac: 0.23, cyFrac: 0.40 },
    // Camille's one rule for it: "unlocks at 20,000 points earned". It is not
    // priced out of reach — 240 runes is reachable long before 20,000 points —
    // it is simply not in the case until then, which makes it the one thing in
    // the shop you cannot buy your way to early.
    needs: { totalPoints: 20000 },
    // Further back again on the card than when worn: the mantle's whole
    // silhouette is below the collar, and at 84px a crop that clips it is a
    // card for a two-hundred-and-forty-rune purchase that shows a blue line.
    cardFrame: { rFrac: 0.195, cyFrac: 0.29 },
  },
]

/**
 * The shop reads top to bottom in price order, which is how a child shops and
 * how Camille asked for these: "in increasing level of gem cost". Sorted here
 * rather than by hand, so adding one later cannot quietly put the ladder out of
 * order. Ties keep the order they were written in.
 */
export const TRINKETS = [...CATALOGUE].sort((a, b) => a.cost - b.cost)

// --- Collectibles --------------------------------------------------------
//
// Some curios come in kinds. An owl is a screech owl, a snowy owl or a barn
// owl; you buy one, and you can collect the others over time. Camille asked for
// it and earrings work the same way, so it is built once here rather than twice.
//
// A kind is written into the id after a colon — `owl:snowy` — and the profile's
// arrays hold that compound id unchanged. Nothing else had to learn a new
// shape: `trinkets` is still a list of ids and `wearing` is still a list of
// ids, so storage, sync and the wardrobe all carried on working without
// knowing kinds exist. The alternative, a parallel `variants: {}` map on the
// profile, would have meant a schema migration on live children's data to buy
// an owl.
//
// Ids are split rather than parsed: everything before the colon is the curio,
// everything after is the kind, and a curio with no kinds never has a colon.

export const baseId = id => String(id || '').split(':')[0]
export const variantKey = id => String(id || '').split(':')[1] || null

/**
 * The curio an id names, with `.variant` filled in when the id carries a kind.
 * An unknown kind resolves to the curio with no variant rather than to null —
 * a saved profile naming an owl that no longer exists should lose the feather,
 * not the owl.
 */
export function trinketById(id) {
  const base = CATALOGUE.find(t => t.id === baseId(id))
  if (!base) return null
  const key = variantKey(id)
  if (!key || !base.variants) return base
  const variant = base.variants.find(v => v.key === key) || null
  // A kind may override the slot: a hoop goes through the lobe and a cuff
  // climbs the upper ear, and those are two different places on the figure, so
  // one of each can be worn at once. That is what Camille meant by "different
  // ear piercing locations", taken literally.
  return variant
    ? { ...base, variant, name: variant.name, blurb: variant.blurb, slot: variant.slot || base.slot }
    : base
}

/** Does she own this exact thing? `owl` means "any owl at all". */
export function ownsTrinket(profile, id) {
  const owned = profile?.trinkets || []
  if (variantKey(id)) return owned.includes(id)
  return owned.some(o => baseId(o) === baseId(id))
}

/** Which kinds of one curio she has collected, in catalogue order. */
export function ownedVariants(profile, id) {
  const base = CATALOGUE.find(t => t.id === baseId(id))
  if (!base?.variants) return []
  const owned = profile?.trinkets || []
  return base.variants.filter(v => owned.includes(`${base.id}:${v.key}`)).map(v => v.key)
}

/** The kinds she has NOT got yet — what a random one is drawn from. */
export const missingVariants = (profile, id) => {
  const base = CATALOGUE.find(t => t.id === baseId(id))
  if (!base?.variants) return []
  const has = new Set(ownedVariants(profile, id))
  return base.variants.filter(v => !has.has(v.key)).map(v => v.key)
}

/**
 * Pick a kind she has not got, for "let the castle choose".
 *
 * Drawn from what is MISSING, never from all of them, so the cheaper option can
 * never hand her a second copy of the owl she already has. A gamble that can
 * waste a child's savings is not a gamble, it is a tax — and she earned those
 * runes one question at a time.
 */
export function rollVariant(profile, id, rand = Math.random) {
  const pool = missingVariants(profile, id)
  if (!pool.length) return null
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]
}

/**
 * What a purchase costs. Letting the castle choose is cheaper than picking,
 * because choosing is worth something and because the discount is what makes
 * the collection affordable to finish.
 */
export const ROLL_DISCOUNT = 0.7
export const variantCost = (trinket, chosen) =>
  Math.round(trinket.cost * (chosen ? 1 : ROLL_DISCOUNT))

/** Worn right now, filtered to the ones she actually owns. */
export function wornTrinkets(profile) {
  const owned = profile?.trinkets || []
  return (profile?.wearing || []).filter(id => owned.includes(id) && trinketById(id))
}

/**
 * Putting one on takes the others of its kind off.
 *
 * Two owls occupy one perch. Without this, wearing a snowy owl over a barn owl
 * drew both in the same place and the collection became a way to make your
 * wizard look broken.
 */
export function wearList(profile, id, on) {
  // Swapped by SLOT, not by curio. Two owls share one perch so one replaces the
  // other, but a lobe hoop and an upper-ear cuff are the same curio in two
  // places and must be able to coexist. Slot is the thing that cannot be shared
  // — it is the reason the slot map exists at all.
  const slot = trinketById(id)?.slot
  const worn = (profile?.wearing || []).filter(x => {
    if (x === id) return false
    return !slot || trinketById(x)?.slot !== slot
  })
  return on ? [...worn, id] : worn
}

/**
 * Can she buy this one? Re-checked wherever it matters rather than trusted from
 * a button, the same as buying a robe.
 */
export function buyTrinketState(profile, trinket, chosen = true) {
  if (!trinket) return { blocked: 'none', cost: 0 }
  const runes = profile?.stones || 0
  const cost = trinket.variants ? variantCost(trinket, chosen) : trinket.cost

  // A locked curio is shown, not hidden. A shelf with a gap in it is a mystery
  // worth playing towards; a shelf that quietly grows a new item one day is
  // just a thing that appeared. The card says what it is waiting for, and
  // `short` is in POINTS here rather than runes, which is why `locked` is a
  // separate reason the UI has to read rather than another kind of 'runes'.
  const want = trinket.needs?.totalPoints || 0
  const have = profile?.totalPoints || 0
  if (want && have < want && !ownsTrinket(profile, trinket.id)) {
    return { blocked: 'locked', cost, needPoints: want, short: want - have }
  }

  if (trinket.variants) {
    const left = missingVariants(profile, trinket.id)
    // Every kind collected: there is nothing left to sell her, and the card
    // says so rather than offering a purchase that would do nothing.
    if (!left.length) return { own: true, complete: true, cost, left: 0 }
    if (runes < cost) return { blocked: 'runes', cost, short: cost - runes, left: left.length }
    return { can: true, cost, left: left.length }
  }

  if (ownsTrinket(profile, trinket.id)) return { own: true, cost }
  if (runes < cost) return { blocked: 'runes', cost, short: cost - runes }
  return { can: true, cost }
}

// --- Framing ------------------------------------------------------------
//
// Two different questions, and they were the same table in Shop.jsx until the
// cauldron turned up and made the difference matter.
//
//   cardFrame — how the SHOP CARD crops, so a curio four pixels across is
//               worth looking at. It is a close-up of a thing for sale.
//   wornFrame — how far back ANY portrait of her has to stand while she is
//               wearing it. Only things that leave the head and shoulders
//               need one, which so far is the cauldron.
//
// They happen to be equal for the cauldron and that is a coincidence, not a
// rule: a crown would want a tight cardFrame and no wornFrame at all.

/**
 * Is she WEARING this curio right now?
 *
 * Owning is not enough for the three on the top shelf: a cloak in a drawer
 * does not hide anybody. Matches on the curio, not the kind, so `worn(p,
 * 'owl')` is true for any owl — and `wornTrinkets` has already dropped
 * anything in `wearing` that she does not actually own.
 */
export const worn = (profile, id) => wornTrinkets(profile).some(w => baseId(w) === id)

/** The default head-and-shoulders crop, and the only one most screens use. */
export const DEFAULT_FRAME = { rFrac: 0.26, cyFrac: 0.46 }

/**
 * How a portrait of someone wearing these should be framed.
 *
 * The LOOSEST wins — the smallest rFrac — because framing is about fitting
 * everything in, and a crop that fits the cauldron also fits the earrings.
 * Returns the default when nothing worn asks for room, so the castle looks
 * exactly as it always did until the day she buys a pot.
 */
export function framingFor(ids = []) {
  let out = DEFAULT_FRAME
  for (const id of ids) {
    const f = trinketById(id)?.wornFrame
    if (f && f.rFrac < out.rFrac) out = f
  }
  return out
}
