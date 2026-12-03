import { neon } from '@neondatabase/serverless'

/**
 * The card in the drawer. See docs/recovery.md.
 *
 *   PUT  /api/recovery  <- { token, rtoken }            -> { ok: true }
 *   POST /api/recovery  <- { rtoken, newToken }         -> { profile }
 *
 * Two methods because they are two operations with two different authorities.
 *
 * PUT attaches a card to an account you can ALREADY reach: it is authorised by
 * the passcode token, so only someone already logged in can set or replace the
 * words. It replaces any existing card, which deliberately kills the old one —
 * a card you have replaced should stop working, like a changed lock.
 *
 * POST exchanges a card FOR access: it takes the recovery token derived from
 * the phrase, registers the caller's new passcode token as an additional way
 * in, and hands back the profile. No server-side session between the halves,
 * nothing stored in between, one round trip.
 *
 * Both tokens are PBKDF2 derivations computed in the browser:
 *
 *   token   = PBKDF2(passcode, "wmm:<name>",          100k)
 *   rtoken  = PBKDF2(phrase,   "wmm:recovery:<name>", 100k)
 *
 * The phrase itself never arrives here, and must never be stored here: the
 * database already holds the credential derived from it, and holding both
 * would mean one leak gave away the lock and the key together.
 *
 * NOT ENUMERABLE, and that is the point. Neither method takes a name, and an
 * unknown credential gets the same 404 as any other miss — there is no answer
 * that distinguishes "wrong words" from "no such child".
 *
 * NOT RATE LIMITED. At fifty bits a phrase this is not how anyone gets in, but
 * it is a free way to make the database work, and it is the first thing to fix
 * the week a stranger's child signs in. Recorded in docs/roadmap.md.
 */

const TOKEN_RE = /^[0-9a-f]{64}$/

export default async function handler(req, res) {
  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'sync not configured' })
  }

  const sql = neon(process.env.DATABASE_URL)
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})

  try {
    // --- attach or replace a card -------------------------------------------
    if (req.method === 'PUT') {
      const { token, rtoken } = body
      if (!TOKEN_RE.test(token || '') || !TOKEN_RE.test(rtoken || '')) {
        return res.status(400).json({ error: 'bad token' })
      }

      const found = await sql`select profile_id from auth where token = ${token}`
      if (!found.length) return res.status(404).json({ error: 'not found' })
      const id = found[0].profile_id

      // One live card per profile, so this replaces rather than accumulates.
      // Two statements, one transaction: a profile must never be left with no
      // card because the insert failed after the delete.
      await sql.transaction([
        sql`delete from recovery where profile_id = ${id}`,
        sql`insert into recovery (rtoken, profile_id) values (${rtoken}, ${id})
            on conflict (rtoken) do update set profile_id = excluded.profile_id`,
      ])

      return res.status(200).json({ ok: true })
    }

    // --- use a card ----------------------------------------------------------
    if (req.method === 'POST') {
      const { rtoken, newToken } = body
      if (!TOKEN_RE.test(rtoken || '') || !TOKEN_RE.test(newToken || '')) {
        return res.status(400).json({ error: 'bad token' })
      }

      const found = await sql`
        select r.profile_id, p.data
        from recovery r
        join profiles p on p.id = r.profile_id
        where r.rtoken = ${rtoken}`
      if (!found.length) return res.status(404).json({ error: 'not found' })

      // An additional way in, not a replacement. The old passcode keeps
      // working, which matters: the other device in the house still has it in
      // localStorage and would otherwise start syncing as a second child.
      await sql`
        insert into auth (token, profile_id) values (${newToken}, ${found[0].profile_id})
        on conflict (token) do nothing`

      res.setHeader('Cache-Control', 'no-store')
      return res.status(200).json({ profile: found[0].data })
    }

    res.setHeader('Allow', 'PUT, POST')
    return res.status(405).json({ error: 'method not allowed' })
  } catch (err) {
    console.error('[recovery]', err?.message || err)
    return res.status(500).json({ error: 'server error' })
  }
}
