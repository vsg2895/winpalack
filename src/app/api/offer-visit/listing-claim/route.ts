import { NextRequest, NextResponse } from 'next/server'

/**
 * A Claim press from a LIST — the home page, `/special-offers`,
 * `/bonuses/<type>` or a casino's page.
 *
 * ── WHY THIS IS NOT ../claim-click ──────────────────────────────────────────
 *
 * That one addresses a visit by the uuid phase 1 handed back, which only
 * exists once the visitor has opened the offer's own page. Every other Claim
 * button on the site is on a card, and the person pressing it never opened
 * that page — so the press carries the OFFER ID instead, and the API attaches
 * it to a session it already has or opens one with no page opens on it.
 *
 * Same proxy reasoning as the other three routes — see ../route.ts. The site
 * key stays on the server, and `sendBeacon` cannot set a header anyway.
 *
 * ── THE VISITOR'S ADDRESS AND COUNTRY ───────────────────────────────────────
 *
 * Stated as `X-Visitor-IP` / `X-Visitor-Country`, exactly as phase 1 does and
 * for the same reason: `API_URL` is behind Cloudflare, which re-states every
 * CF-* header for whoever called it on the outbound hop, so forwarding them
 * verbatim files every press under this server's own address. Without these
 * two the row would carry the hosting provider's country and the throttle
 * would put every visitor of this site into one bucket.
 *
 * ALWAYS 204, including when the environment is unset, the body is unreadable
 * or the API is down. The visitor is mid-tap on a link to the operator; a
 * status this returns can only ever delay that, never improve it.
 */
const SITE = process.env.NEXT_PUBLIC_SITE_SLUG
const API = process.env.API_URL
const KEY = process.env.API_SITE_KEY

function visitorIp(req: NextRequest): string | null {
  const direct = req.headers.get('cf-connecting-ip') ?? req.headers.get('x-real-ip')
  if (direct && direct.trim() !== '') return direct.trim()

  const chain = req.headers.get('x-forwarded-for')
  if (chain) {
    const first = chain.split(',')[0]?.trim()
    if (first) return first
  }

  return null
}

export async function POST(req: NextRequest) {
  if (!KEY || !SITE || !API) {
    return new NextResponse(null, { status: 204 })
  }

  let payload: { special_offer_id?: unknown; page_url?: unknown }
  try {
    payload = await req.json()
  } catch {
    return new NextResponse(null, { status: 204 })
  }

  // Checked here so nothing but a positive integer is ever forwarded; the API
  // declines anything else quietly, but there is no reason to spend the call.
  const offerId = Number(payload.special_offer_id)
  if (!Number.isInteger(offerId) || offerId < 1) {
    return new NextResponse(null, { status: 204 })
  }

  const pageUrl = typeof payload.page_url === 'string' ? payload.page_url.slice(0, 2000) : undefined

  const headers: Record<string, string> = {
    'X-Site-Key': KEY,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  }

  for (const name of ['user-agent', 'accept-language', 'referer']) {
    const value = req.headers.get(name)
    if (value) headers[name] = value
  }

  const ip = visitorIp(req)
  if (ip) headers['X-Visitor-IP'] = ip

  const country = req.headers.get('cf-ipcountry')?.trim()
  if (country) headers['X-Visitor-Country'] = country

  try {
    const res = await fetch(`${API}/sites/${SITE}/special-offer-visits/listing-claim-click`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ special_offer_id: offerId, ...(pageUrl ? { page_url: pageUrl } : {}) }),
      // The browser is already navigating away; a slow API must not hold this
      // route open behind it.
      signal: AbortSignal.timeout(3000),
    })

    // Loud in the container log, silent to the visitor — a misconfigured key
    // and a working tracker must not look identical from outside.
    if (!res.ok && res.status !== 204) {
      console.error(`[listing-claim] upstream ${res.status}`)
    }
  } catch {
    /* tracking never surfaces an error to a visitor */
  }

  return new NextResponse(null, { status: 204 })
}
