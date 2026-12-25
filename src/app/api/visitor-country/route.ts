import { NextRequest, NextResponse } from 'next/server'
import { API_URL } from '@/lib/config'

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
 * `{ country: 'DE' }`, or `{ country: null }`.
 *
 * Cloudflare's own non-answers are dropped: `XX` when it cannot place the
 * address, `T1` for Tor. When the header is absent altogether — a deployment
 * not behind Cloudflare, a local request — the PLATFORM'S OWN lookup is asked
 * instead, through the API, which is the same provider the admin's Country
 * column is filled from.
 *
 * Null leaves the picker on "not selected", which is never an error: the field
 * is optional, and a wrong preselection is worse than none.
 */
const SITE = process.env.NEXT_PUBLIC_SITE_SLUG
const API = API_URL
const KEY = process.env.API_SITE_KEY

// Per visitor, so it is never shared between two of them, and short enough
// that a reconnection from somewhere else is not remembered.
const CACHE = { 'Cache-Control': 'private, max-age=300' }

/**
 * Which path produced the answer, as a response header.
 *
 * `header` is the free one: Cloudflare already decided, nothing was bought.
 * `platform` means it fell through to the API and a lookup may have been
 * billed. `none` means no answer at all.
 *
 * It exists because those three are indistinguishable from outside, and the
 * difference is the whole cost of this feature — `curl -sI` on any site says
 * at once whether Cloudflare's IP Geolocation is actually switched on. It
 * names no address and says nothing about the visitor.
 */
function reply(country: string | null, source: 'header' | 'platform' | 'none') {
  return NextResponse.json({ country }, { headers: { ...CACHE, 'X-Country-Source': source } })
}

/**
 * The platform's own lookup, for when Cloudflare did not answer.
 *
 * It is the SAME provider the admin's Country column is filled from, so the
 * picker and that column cannot disagree about one address, and the result is
 * cached upstream per address for seven days.
 *
 * The browser's address is stated as `X-Visitor-IP`, exactly as the newsletter
 * proxy states it and for exactly the same reason: this call enters Cloudflare
 * a second time, which re-writes CF-Connecting-IP for whoever made it — this
 * server. Without the header the API would place every visitor of this site in
 * our datacentre's country.
 *
 * Fails soft in every direction. A missing key, a slow API, a non-200: all of
 * them are "no preselection", which is a supported state. The 2.5s ceiling is
 * there so a hung upstream cannot hold this function open; nothing on the page
 * is waiting for the answer anyway.
 */
async function fromPlatform(req: NextRequest): Promise<string | null> {
  if (!KEY || !SITE || !API) return null

  const direct = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-real-ip')
  const chain = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  const ip = direct?.trim() || chain

  if (!ip) return null

  try {
    const res = await fetch(`${API}/sites/${SITE}/visitor-country`, {
      headers: { 'X-Site-Key': KEY, Accept: 'application/json', 'X-Visitor-IP': ip },
      signal: AbortSignal.timeout(2500),
      cache: 'no-store',
    })

    if (!res.ok) return null

    const data = (await res.json()) as { country?: string | null }
    const code = data.country?.trim().toUpperCase()

    return code && code.length === 2 ? code : null
  } catch {
    return null
  }
}

export async function GET(req: NextRequest) {
  const raw = req.headers.get('cf-ipcountry')?.trim().toUpperCase()

  // Cloudflare's own non-answers. Letting these through would put every
  // unplaceable visitor under whichever country sorts first.
  const fromHeader = raw && raw.length === 2 && raw !== 'XX' && raw !== 'T1' ? raw : null

  // The header FIRST, always. It is free, already decided and present on
  // virtually every production request, so the paid path below is the
  // exception rather than the rule — which is what keeps this from being a
  // lookup per visitor.
  if (fromHeader) {
    return reply(fromHeader, 'header')
  }

  const country = await fromPlatform(req)

  return reply(country, country ? 'platform' : 'none')
}
