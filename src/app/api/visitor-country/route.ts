import { NextRequest, NextResponse } from 'next/server'

/**
 * The visitor's own country, for preselecting the subscribe form's picker.
 *
 * ── WHY THIS IS A ROUTE HANDLER AND NOT READ IN THE LAYOUT ─────────────────
 *
 * The subscribe form is rendered by `layout.tsx`, which is STATICALLY
 * GENERATED. Reading `headers()` there would opt the entire site out of static
 * rendering — every page would become dynamic, ISR would stop applying and SEO
 * would be served from a server render per request. That is a catastrophic
 * price for preselecting one dropdown.
 *
 * A route handler is dynamic by default and costs nothing to the pages. The
 * form asks for this once after it hydrates, and nothing about the page waits
 * for the answer.
 *
 * ── WHERE THE ANSWER COMES FROM ────────────────────────────────────────────
 *
 * `cf-ipcountry`, set by Cloudflare on the request THE BROWSER made to this
 * server. It is free, instant and already present — no lookup is bought.
 *
 * Note the direction, because the opposite mistake is the one this codebase
 * has already made twice: the newsletter proxy must NOT forward this header
 * upstream, since that call enters Cloudflare a second time and comes back
 * describing OUR datacentre. Here we are reading the browser's own request, so
 * the header means what it says. See `lib/visitorHeaders.ts`.
 *
 * ── WHAT IT ANSWERS WITH ───────────────────────────────────────────────────
 *
 * `{ country: 'DE' }`, or `{ country: null }` — for a request with no header
 * at all (every local dev request, and any deployment not behind Cloudflare),
 * and for the values Cloudflare uses that are not places: `XX` when it cannot
 * place the address and `T1` for Tor. Null leaves the picker on "not
 * selected", which is exactly what was asked for and is never an error: the
 * field is optional, and a wrong preselection is worse than none.
 */
export async function GET(req: NextRequest) {
  const raw = req.headers.get('cf-ipcountry')?.trim().toUpperCase()

  // Cloudflare's own non-answers. Letting these through would put every
  // unplaceable visitor under whichever country sorts first.
  const country = raw && raw.length === 2 && raw !== 'XX' && raw !== 'T1' ? raw : null

  return NextResponse.json(
    { country },
    {
      // Per visitor, so it is never shared between two of them, and short
      // enough that a reconnection from somewhere else is not remembered.
      headers: { 'Cache-Control': 'private, max-age=300' },
    },
  )
}
