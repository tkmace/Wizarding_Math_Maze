import { neon } from '@neondatabase/serverless'

/**
 * Cloud mirror for a wizard's progress.
 *
 *   GET  /api/profile?token=<hex>   -> { profile } | 404
 *   PUT  /api/profile               <- { token, profile } -> { profile }
 *
 * The wire contract has not changed and must not: a browser tab left open
 * across a deploy keeps working. What changed underneath is that a token is no
 * longer the profile's identity, only a way to reach one — see docs/recovery.md
 * and api/schema.sql. The lookup is a join through `auth`, so a profile can
 * have several credentials: the passcode she uses, the passcode still sitting
 * in the other device's localStorage, and whatever a recovery adds.
 *
 * The token is PBKDF2(passcode, salt="wmm:<name>") computed in the browser. The
 * passcode never reaches this function, so the token is both the lookup key and
 * the only credential: a wrong passcode derives a token matching no row.
 *
 * The one-time claim path for players carried over from the old v1 database
 * has been removed: everyone who was coming across has come across. The
 * `legacy_players` table is untouched and can be dropped whenever you like.
 */

const TOKEN_RE = /^[0-9a-f]{64}$/
const MAX_BYTES = 64 * 1024      // a profile with years of fact history is ~20 kB

export default async function handler(req, res) {
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'sync not configured' })
  }

  const sql = neon(process.env.DATABASE_URL)

  try {
    if (req.method === 'GET') {
      const { token } = req.query
      if (!TOKEN_RE.test(token || '')) return res.status(400).json({ error: 'bad token' })

      const rows = await sql`
        select p.data
        from auth a
        join profiles p on p.id = a.profile_id
        where a.token = ${token}`
      if (!rows.length) return res.status(404).json({ error: 'not found' })

      res.setHeader('Cache-Control', 'no-store')
      return res.status(200).json({ profile: rows[0].data })
    }

    if (req.method === 'PUT') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body
      const { token, profile } = body || {}
      if (!TOKEN_RE.test(token || '')) return res.status(400).json({ error: 'bad token' })
      if (!profile || typeof profile !== 'object' || !profile.name) {
        return res.status(400).json({ error: 'bad profile' })
      }
      if (JSON.stringify(profile).length > MAX_BYTES) {
        return res.status(413).json({ error: 'profile too large' })
      }
      // Belt and braces: the client strips both before sending, and we refuse
      // to persist either even if a future client forgets to. The passcode is
      // obvious. The phrase matters just as much and is easier to overlook —
      // storing it next to the credential derived from it would mean one leak
      // gave away both the lock and the key.
      delete profile.passcode
      delete profile.phrase

      const name = String(profile.name).slice(0, 40)
      const plays = Number.isFinite(profile.plays) ? Math.trunc(profile.plays) : 0

      const found = await sql`select profile_id from auth where token = ${token}`

      if (found.length) {
        // Plain last-writer-wins would let a stale tab clobber a newer device,
        // so a write only lands if it represents at least as much play as what
        // is already stored.
        await sql`
          update profiles
             set data = ${profile}, name = ${name}, plays = ${plays}, updated_at = now()
           where id = ${found[0].profile_id}
             and ${plays} >= plays`
        return res.status(200).json({ profile })
      }

      // First write for this credential: a new profile and the credential that
      // reaches it, in one statement so one cannot exist without the other.
      // `profiles.token` is still written for one release so a rollback to the
      // previous deployment finds its rows.
      //
      // The `existing` arm is not paranoia. If this were ever rolled back and
      // rolled forward again, the old deployment would have written profiles
      // rows with no matching auth row, and a blind insert would then point a
      // credential at a profile id that was never created. The union picks up
      // whichever profile actually ended up there.
      await sql`
        with ins as (
          insert into profiles (id, token, name, data, plays, updated_at)
          values (gen_random_uuid(), ${token}, ${name}, ${profile}, ${plays}, now())
          on conflict (token) do nothing
          returning id
        ), existing as (
          select id from profiles
           where token = ${token} and not exists (select 1 from ins)
        )
        insert into auth (token, profile_id)
        select ${token}, id from (select id from ins union all select id from existing) t
        on conflict (token) do nothing`

      return res.status(200).json({ profile })
    }

    res.setHeader('Allow', 'GET, PUT')
    return res.status(405).json({ error: 'method not allowed' })
  } catch (err) {
    console.error('[profile]', err?.message || err)
    return res.status(500).json({ error: 'server error' })
  }
}
