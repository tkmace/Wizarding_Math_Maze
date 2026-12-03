# Account recovery

How a child who has forgotten her passcode gets back into her castle, and why
it is built this way rather than the obvious way.

Status: designed and implemented, and deliberately opt-in — see "What this is
not" for why that is the whole shape of the feature rather than a detail. The schema migration in `api/schema.sql` must
be run by hand against the production database before the feature works; until
then the new endpoints return 503 and the rest of the game is unaffected.

---

## The problem

Children forget four digits. It has happened three times now, twice to the same
child, and today it is unrecoverable by design: the passcode is the only key
there has ever been.

```
token = PBKDF2-SHA256(passcode, salt = "wmm:<lowercased name>", 100_000 iterations)
```

That token is the primary key of the `profiles` table and the only thing
`GET /api/profile` accepts. The passcode never leaves the browser, so the server
cannot help — it has no idea which row belongs to which child, and it cannot be
asked. Forget the passcode and the row is orphaned: still there, still paid for,
unreachable forever.

The local copy survives, because `localStorage` holds the passcode in clear for
`loadProfile` to compare against. That is how the last incident was resolved —
by reading it out of the browser on the device she had last used. That is a
workaround available to a parent who writes software, on a device that still has
the profile. It is not a recovery mechanism.

---

## What must not change

These are the properties the current design buys, and anything added has to keep
them. They are the reason the easy answer is the wrong one.

1. **The API cannot be enumerated.** `GET /api/profile` takes a token and
   nothing else. There is no endpoint that answers "is there a wizard called
   Camille", and nothing that takes a name. A child's existence cannot be
   probed.
2. **The server never learns a credential.** Only a PBKDF2 derivation of one
   arrives. A database leak does not hand over anybody's passcode.
3. **No personal data about children is collected.** Not an email, not an age,
   not a parent's name. The only identifying thing stored is a first name, and
   that is already more than the design is comfortable with.
4. **Nothing in the recovery path can make a child feel stupid for forgetting.**
   The one rule applies to error messages too.

And one property that is often assumed and is **not** true, stated here because
the first draft of this document got it wrong: the `profiles` table stores
`name` in plaintext next to the blob. Anyone holding the connection string can
list every child using the app. The guarantee is "the public API cannot be
enumerated", not "the database cannot identify anyone".

---

## Why not email

The obvious answer is a parent's email address and a reset link. It is rejected,
and this section exists so it is not re-proposed every six months.

- **It is personal data about a child.** A parent's email tied to a child's
  account is COPPA territory in the US. That is a question for someone
  qualified, not a design call made at a kitchen table.
- **It creates the durable identifier the whole scheme exists to avoid.** The
  reason there is no account to send a reset about is deliberate.
- **It requires the enumeration oracle.** "Send me a reset link" must answer
  whether an account exists for that address. Rate-limit it, make the response
  deliberately vague, it is still the probe this design does not have.
- **It is a pile of infrastructure** for three children: a mail sender, domain
  authentication, a reset-token table with expiry, and a new public endpoint
  that is now the most attacked surface in the app.

Also rejected, recorded so it stays rejected: a "forgot your passcode" panel
behind a hard sum, revealing the passcode already sitting in `localStorage`. In
a maths app a maths lock gets easier exactly as the child it is locking gets
better, and the children most likely to beat it are the ones using the app most.
A nine-year-old here can already do 17 × 23. Any gate wants to be a grown-up's
secret or nothing.

---

## What this is not

Worth saying before the design, because it is the first thing a clear-eyed
reader notices and the reason the feature is built the way it is.

**A recovery phrase is another secret somebody has to keep.** It is five words
instead of four digits, and if the card is lost it is exactly as gone as the
passcode was. Tom's words after sitting with it for a week: *"this is just a
little bit better than a code the kid has to remember — essentially another
code in words."* That is accurate, and the three things it does buy are narrow:

- It is kept by a **grown-up**, on paper, rather than by a seven-year-old in her
  head. That is the whole of the improvement, and it is a real one, because the
  thing that keeps failing is a child's memory rather than the scheme.
- It works on **another device**. The passcode in `localStorage` only helps on
  the tablet that already has it — which is not the case this exists for.
- It can be **replaced** without losing her progress.

What it does not do is remove the need for somebody to keep something safe. No
design on this list does, short of an account with an email on it, and that is
the thing being deliberately avoided.

So it is **opt-in and quiet**. There is a button in the castle and nothing
else: no prompt during sign-up, no card over the maze, no reminder. An app that
nags a child about a secret a parent has to look after is worse than one that
waits to be asked, and a feature that is only sometimes worth it should not be
thrust at everybody. The grown-up who wants a backstop presses the button; the
family that would rather not think about it never sees it.

That is also the honest reason recovery is not advertised as a safety net: most
accounts will not have a card, and the app should not imply otherwise.

## The design: a second credential, written on a card

At sign-up the browser generates five random words and shows them once, with
copy aimed at the grown-up in the room: write these down, they are how you get
back in. A second token is derived from them and stored server-side as another
credential for the same profile.

```
rtoken = PBKDF2-SHA256(phrase, salt = "wmm:recovery:<lowercased name>", 100_000)
```

Everything the passcode token gets, the phrase token gets: derived in the
browser, never sent in the clear, useless for enumeration. The phrase is a
bearer credential — whoever holds the card can get into that account, which is
exactly what a recovery mechanism is for, and why the card belongs in a drawer
rather than on the fridge.

### The architectural change this forces

The passcode is currently both *the credential* and *the identity*: the row is
keyed by the token derived from it. That is fine right up to the moment a
profile needs a second way in, and then it falls apart — you cannot add a
credential to a row whose primary key *is* the credential, and changing a
passcode means rewriting a primary key and every reference to it.

So identity and credentials separate:

```
profiles (id uuid PK, name, data jsonb, plays, updated_at)   -- who she is
auth     (token PK -> profile_id)                            -- a way in
recovery (rtoken PK -> profile_id, one per profile)          -- the card
```

A profile is a thing. A token is one of possibly several ways to reach it. This
is a small change that pays for itself immediately:

- **Recovery** inserts an `auth` row. No rewriting of keys, no migration of data.
- **Changing a passcode** is the same insert, and the old passcode keeps working
  until it is removed — which matters, because the other device in the house
  still has the old one in `localStorage` and will keep syncing under it. Both
  tokens resolve to the same profile, so the two devices stay one child.
- **The duplicate-account problem** — the same child signing up twice on two
  devices because the passcode was typed differently — becomes repairable by
  pointing two `auth` rows at one profile, instead of being a dead end.

`profiles.token` is kept for one release and still written, holding the
credential that created the profile. It is unused by the new code and exists so
a rollback to the previous deployment still finds its rows. A follow-up drops it.

---

## Data model

See `api/schema.sql` for the exact statements. It is idempotent — safe to run
twice — and additive, so the previous deployment keeps working while it is
applied.

```sql
profiles                          -- unchanged except for the new id
  id          uuid  not null unique      -- new: stable identity
  token       text  primary key          -- retained for rollback, now redundant
  name        text
  data        jsonb
  plays       int
  updated_at  timestamptz

auth                              -- new
  token       text  primary key          -- PBKDF2(passcode, "wmm:<name>")
  profile_id  uuid  -> profiles(id) on delete cascade
  created_at  timestamptz

recovery                          -- new
  rtoken      text  primary key          -- PBKDF2(phrase, "wmm:recovery:<name>")
  profile_id  uuid  -> profiles(id) on delete cascade, UNIQUE
  created_at  timestamptz
```

`recovery.profile_id` is unique: one live card per child. Generating new words
replaces the old row, which deliberately invalidates the card in the drawer. A
card you have lost should stop working; a card you have replaced should stop
working too.

Both foreign keys cascade on delete, so deleting a profile — which the app
cannot yet do, and which going public will require — takes its credentials with
it rather than leaving orphans.

---

## API

The existing client contract does not change. `GET /api/profile?token=` and
`PUT /api/profile {token, profile}` behave exactly as before; only the lookup
behind them changes, from a primary-key read on `profiles` to a join through
`auth`. A browser tab left open across the deploy keeps working.

One new function, two methods, because they are two different operations with
two different authorities:

**`PUT /api/recovery {token, rtoken}`** — attach a card to an account you can
already reach. Authorised by the passcode token, so only someone already logged
in can set or replace the words. Replaces any existing card for that profile.

**`POST /api/recovery {rtoken, newToken}`** — exchange a card for access.
Resolves the phrase to a profile, registers `newToken` as an additional `auth`
row, and returns the profile. One round trip, no server-side session, nothing
stored between the two halves of the flow.

Both reject anything that is not 64 hex characters before touching the database,
and both answer an unknown credential with the same 404 as any other miss. There
is no response that distinguishes "wrong words" from "no such account", which is
the enumeration property restated.

---

## How strong is the phrase

The wordlist is **1024 words** — `src/game/words.js` — so each word is exactly
10 bits and choosing one is a clean 10-bit read with no modulo bias. Five words
is **50 bits**: about a quadrillion phrases.

This is lower than the 55 bits discussed when the decision was made, and the
reason is worth recording. That figure assumed a 2048-word list. Building one
meant either shipping the BIP-39 list, which contains `addict`, `crime`,
`poverty` and `weapon` and does not belong on a card in a child's bedroom, or
hand-curating twice as many words than could be vouched for. The list is
therefore 1024 words, all of them concrete, child-safe, three to seven letters,
with no two sharing their first four letters and no British/American spelling
splits — a card reading `harbour` that gets typed back as `harbor` is a failed
recovery.

What 50 bits buys, given that a guess costs the attacker a 100,000-iteration
PBKDF2 derivation: roughly 2^68 hash operations to crack one card from a leaked
database, and online guessing is hopeless at any rate the API could physically
serve. For comparison, the four-digit passcode it backs up is 13 bits.

`PHRASE_WORDS` in `src/game/recovery.js` is a single constant. Six words is 60
bits if the extra line on the card is ever judged worth it.

### What this does not defend against

Said plainly, because a security section that only lists wins is marketing.

- **No rate limiting.** `POST /api/recovery` can be hammered. At 50 bits that is
  not how anyone gets in, but the endpoint is also a free way to make the
  database do work. Vercel's platform limits are the only thing in the way.
  Acceptable for three children; not acceptable the week a stranger's child
  signs in, and listed as such in `docs/roadmap.md`.
- **The card is a bearer credential.** Anyone holding it can get into that
  account. A sibling who finds the card can read her sister's progress page.
  This is the same trust model as the four digits, which a sibling can also
  watch being typed.
- **The phrase is stored in `localStorage` on the device that generated it**, so
  a grown-up can look the words up again later rather than losing them with the
  card. It is stripped before sync exactly as the passcode is — both in the
  client, in `sync.push`, and again in the API, which refuses to persist either
  even if a future client forgets. The database must never hold both a
  credential and the secret that derives it.
- **A leaked database still identifies every child by first name.** Recovery
  does not change that, and does not make it worse.

---

## The flows

**Setting one up.** A button in the castle, `🗝️ Set up recovery words`, and
that is the only way in. The words appear with a short line addressed to the
grown-up and a confirmation that they have been written down.

Nothing prompts for it: not at sign-up, not after a login, not ever. An earlier
version had a dismissible card that returned each session until it was acted on,
on the reasoning that nobody goes looking for a feature they do not know exists.
That reasoning is sound and was rejected anyway — see "What this is not". The
cost of the nudge lands on every child every session, and the benefit lands on
the one family in three that would have set it up anyway. `recoverflow.mjs`
asserts the absence, because a removed prompt is exactly the kind of thing that
comes back later as somebody's good idea.

**Forgotten the passcode.** A quiet link on the login screen, worded as a thing
that happens rather than a thing that went wrong. Name, the five words, a new
four-digit passcode. On success she is in her own castle with her own progress,
and the new passcode works everywhere from then on. The old one keeps working
too, on the device that still remembers it, because both tokens now resolve to
the same profile.

**Looking the words up again.** Available from the castle on the device that
generated them, for the parent who has lost the card but can still get in. If
the words are gone from that device too, new ones can be generated — which
replaces the card rather than revealing the old one, because the old one is not
recoverable by anybody, including us. That is the design working.

---

## Failure modes

| What happens | What the player sees |
|---|---|
| Database not migrated yet | Recovery endpoints 503; sign-up and play unaffected; no card is offered |
| Sync unavailable (no `DATABASE_URL`, offline) | The card is generated and stored locally, attached to the cloud on the next successful sync |
| Words typed with odd spacing, capitals, punctuation | Accepted — the phrase is normalised to lowercase single-spaced before derivation |
| A word misspelled | Rejected before any network call, naming which word is not in the list |
| Right words, wrong name | 404, same as any other miss — the name is part of the salt |
| Two devices, two passcodes | Both `auth` rows resolve to one profile; the merge in `sync.js` handles the rest |

---

## Testing

- `recoverytest.mjs` (pure node) — the wordlist's integrity, phrase generation,
  normalisation, validation, and the entropy arithmetic, so the constant and the
  list can never silently disagree.
- `recoverflow.mjs` (Playwright) — the whole flow against a **fake API** that
  implements the three endpoints over in-memory maps: sign up, take the card,
  log out, forget, recover with the words, land in the castle with progress
  intact. It exercises the real client crypto and the real contract.
- The stripping of both secrets is asserted inside `recoverflow.mjs` rather
  than in `synctest.mjs`, because the fake API there can see every byte that
  was actually sent: it checks each write for a `passcode` and a `phrase`, and
  checks the stored profile for both again.

**What is not tested: the SQL.** There is no Postgres in the test environment
and the Neon driver speaks HTTP, so `api/schema.sql` and the new queries in
`api/profile.js` are unexercised until they are run against the real database.
This is the weakest part of the change and is called out rather than papered
over. The mitigations are that the migration is idempotent and additive, that
the old column and the old deployment both still work if it is rolled back, and
that `api/verify.sql` is a read-only script whose output says in words whether
the migration landed correctly.

---

## Rollout

1. Run `api/schema.sql` against production. Additive and idempotent; the running
   deployment is unaffected by it.
2. Run `api/verify.sql`. Every profile should have exactly one `auth` row and an
   `id`; it says so or says what is wrong.
3. Deploy. The new code reads through `auth`. If anything is wrong, rolling back
   to the previous deployment still works, because `profiles.token` is still
   there and still written.
4. Set up a card for each of the three existing children.
5. A follow-up release drops `profiles.token` once the join has been running
   without incident.
