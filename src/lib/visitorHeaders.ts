import type { NextRequest } from 'next/server'

/**
 * Who this server is calling the API ON BEHALF OF.
 *
 * ── Why the obvious headers cannot be forwarded ─────────────────────────────
 *
 * Every route handler under `src/app/api/` calls the API with this site's key,
 * and `API_URL` is the API's PUBLIC hostname — which is itself behind
 * Cloudflare. So the call leaves this server and enters Cloudflare a SECOND
 * time, and Cloudflare re-states every CF-* header for whoever made it. That
 * is this server. Forwarding `cf-connecting-ip` or `cf-ipcountry` therefore
 * hands the API the hosting provider's address and the datacentre's country,
 * silently, and indistinguishably from a correct answer.
 *
 * Two things broke on that, and both were invisible from outside:
 *
 *  - every Special Offer visit and every forum registration was recorded as
 *    this host rather than the visitor (see the API's VisitorIpResolver), and
 *  - every per-IP RATE LIMIT collapsed into a per-SITE one, because Laravel's
 *    `throttle:` middleware keys on the address it sees. Registration admitted
 *    ten accounts A DAY across the whole domain; the seventh person to sign in
 *    within a minute was refused because six strangers had.
 *
 * So both facts are read from the request the BROWSER made and sent under
 * names no proxy in the path claims. The API believes them because this call
 * carries `X-Site-Key`, which only this server holds — and only from a trusted
 * proxy, so a direct caller forging them is still keyed on its own address.
 *
 * `api/offer-visit/route.ts` does the same thing with its own copy: it also
 * forwards an audit set of headers this helper has no business carrying.
 */
export function visitorHeaders(
  req: NextRequest,
  base: Record<string, string>,
): Record<string, string> {
  const headers: Record<string, string> = { ...base }

  // Cloudflare sets these on the way IN, where they are correct and describe
  // the visitor; only the outbound hop re-states them. Read them here, while
  // they still mean what they say.
  const direct = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-real-ip')
  // Leftmost entry of the chain is the originating client.
  const chain = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  const ip = direct?.trim() || chain

  if (ip) headers['X-Visitor-IP'] = ip

  const country = req.headers.get('cf-ipcountry')?.trim()

  if (country) headers['X-Visitor-Country'] = country

  /*
   * WHAT the visitor's browser is — the other half of the two facts above.
   *
   * The API cannot read this itself either. By the time the call arrives the
   * `User-Agent` header is NODE'S, because this server is the one making it —
   * exactly the trap the address headers exist for, and with exactly the same
   * failure mode: every subscriber and every member filed under the same
   * server-side fetch agent, silently, and indistinguishably from a real one.
   *
   * So the browser's own is forwarded under a name no proxy in the path
   * claims, and believed on the same terms as the rest.
   */
  const ua = req.headers.get('user-agent')?.trim()

  if (ua) headers['X-Visitor-UA'] = ua

  return headers
}
