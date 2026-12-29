import { NextRequest, NextResponse } from 'next/server'
import { API_URL } from '@/lib/config'
import { visitorHeaders } from '@/lib/visitorHeaders'

/**
 * Register.
 *
 * Deliberately sets NO cookie: the API does not sign a new account in, because
 * the address is unconfirmed and every write endpoint would refuse it. Handing
 * back a session here would make an unusable account look like a working one.
 *
 * The honeypot is forwarded verbatim, empty included — the server decides what
 * looks automated, and a proxy that stripped the field would disable the trap.
 */
const SITE = process.env.NEXT_PUBLIC_SITE_SLUG
const API = API_URL
const KEY = process.env.API_SITE_KEY

export async function POST(req: NextRequest) {
  if (!KEY || !SITE || !API) {
    return NextResponse.json({ message: 'Forum is not configured.' }, { status: 500 })
  }

  let payload: Record<string, unknown>

  try {
    const body = await req.json()
    payload = {
      display_name: String(body.display_name ?? ''),
      email: String(body.email ?? ''),
      password: String(body.password ?? ''),
      /*
       * Forwarded explicitly, because this handler WHITELISTS fields rather
       * than passing the body through — anything not named here is dropped
       * silently, which is exactly what happened to this field on its first
       * attempt. `=== true` so a client cannot smuggle a truthy string past the
       * server's `boolean` rule.
       */
      marketing_consent: body.marketing_consent === true,
      website: String(body.website ?? ''),
      /*
       * What the browser is. Whitelisted like everything else here — the
       * handler drops anything it does not name, which is how
       * `marketing_consent` was silently lost on its first attempt.
       *
       * Forwarded verbatim and un-inspected: App\Support\DeviceProfile is the
       * one place that trims, bounds and drops, so a second opinion here would
       * be a second definition to keep in step.
       */
      ...(body.device && typeof body.device === 'object' ? { device: body.device } : {}),
      /*
       * The country the member chose. Whitelisted like everything else here,
       * for the same reason — this handler drops what it does not name, which
       * is how `marketing_consent` was silently lost on its first attempt.
       *
       * Sent only when non-empty. An untouched select posts '', and omitting
       * the key is what makes the server's `nullable` rule read it as "not
       * stated"; forwarding the empty string would work too, but the key's
       * absence is the honest shape and matches the subscribe proxy.
       *
       * Forwarded AS TYPED. App\Support\Countries is the one place that
       * decides whether 'de' and 'DE' are the same country and whether a code
       * exists at all, so normalising here would be a second opinion to keep in
       * step.
       */
      ...(String(body.country_code ?? '').trim() ? { country_code: String(body.country_code).trim() } : {}),
    }
  } catch {
    return NextResponse.json({ message: 'Malformed request.' }, { status: 400 })
  }

  const res = await fetch(`${API}/sites/${SITE}/forum/members/register`, {
    method: 'POST',
    headers: visitorHeaders(req, {
      'X-Site-Key': KEY,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    }),
    body: JSON.stringify(payload),
  })

  const json = await res.json().catch(() => ({}))

  // Status and validation errors forwarded as-is so the form can show which
  // field was wrong — except that the honeypot is never named, which the API
  // already handles.
  return NextResponse.json(json, { status: res.status })
}
