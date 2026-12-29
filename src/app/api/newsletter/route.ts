import { NextRequest, NextResponse } from 'next/server'
import { API_URL } from '@/lib/config'
import { visitorHeaders } from '@/lib/visitorHeaders'

// Wraps the upstream newsletter subscribe endpoint so API_SITE_KEY stays
// server-side only. Called by the client NewsletterForm component.
const SITE = process.env.NEXT_PUBLIC_SITE_SLUG
// Resolved through the same helper lib/api.ts uses. Reading process.env.API_URL
// directly made this route the ONLY thing in the app that hard-required that
// variable: config.ts treats it as an optional override with a real fallback, so
// an environment without it served every page fine and 500'd on every subscribe.
const API = API_URL
const KEY = process.env.API_SITE_KEY

export async function POST(req: NextRequest) {
  if (!KEY || !SITE || !API) {
    return NextResponse.json({ ok: false }, { status: 500 })
  }

  let email: string
  // What the browser is. Optional in every part: a client with
  // JavaScript off simply sends nothing and subscribes normally.
  let device: unknown
  let fullName: string
  let website: string
  // The country the visitor CHOSE on the form. Optional at every step: an
  // untouched picker posts '' and the upstream Form Request treats that as
  // "not stated" rather than refusing the signup.
  let countryCode: string
  // The page the form was on. Optional at every step: a client that sends
  // nothing subscribes exactly as before.
  let sourcePath: string
  try {
    const body = await req.json()
    email = String(body.email ?? '')
    device = body.device
    // Honeypot. Forwarded verbatim so the SERVER decides — a proxy that
    // silently dropped it would disable the trap for every site at once.
    website = String(body.website ?? '')
    // Optional — only some forms (e.g. the subscribe modal) collect a name.
    fullName = String(body.full_name ?? '').trim()
    // Forwarded as typed. App\Support\Countries is the one place that decides
    // whether 'de' and 'DE' are the same country and whether a code exists at
    // all, so normalising here would be a second opinion to keep in step.
    countryCode = String(body.country_code ?? '').trim()
    /*
     * WHICH PAGE the visitor subscribed from. Forwarded as stated — the API's
     * App\Support\SignupSource is the one place that strips the origin, the
     * query string and the fragment and decides what gets stored, so trimming
     * or rewriting it here would be a second opinion to keep in step.
     *
     * Whitelisted like every other field: this handler drops anything it does
     * not name.
     */
    sourcePath = String(body.source_path ?? '').trim()
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 })
  }

  const res = await fetch(`${API}/sites/${SITE}/newsletter`, {
    method: 'POST',
    headers: visitorHeaders(req, {
      'X-Site-Key': KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    }),
    body: JSON.stringify({
      email,
      ...(fullName ? { full_name: fullName } : {}),
      ...(website ? { website } : {}),
      ...(countryCode ? { country_code: countryCode } : {}),
      ...(sourcePath ? { source_path: sourcePath } : {}),
      // Forwarded verbatim: App\Support\DeviceProfile is the one place
      // that trims, bounds and drops.
      ...(device && typeof device === 'object' ? { device } : {}),
    }),
  })

  // Forward the upstream status + body so the client can surface validation
  // messages (e.g. 422 "You are already subscribed.").
  const data = await res.json().catch(() => ({}))
  // The upstream body is forwarded verbatim, which now includes `suggestion`
  // and `suggested_email` on a 422 — the only validation detail a visitor is
  // ever shown, because it is about their own address and turns a dead form
  // into a corrected signup.
  return NextResponse.json(data, { status: res.status })
}
