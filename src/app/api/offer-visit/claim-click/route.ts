import { NextRequest, NextResponse } from 'next/server'

/**
 * Phase 3: the Claim button was pressed.
 *
 * Same proxy reasoning as phases 1 and 2 — see ../route.ts. The site key stays
 * on the server, and the visit is addressed by the uuid the page generated, so
 * no database id ever reaches the browser.
 *
 * ALWAYS 204, including when the environment is unset, the body is unreadable
 * or the API is down. The visitor is mid-tap on a link to the operator; a
 * status this returns can only ever delay that, never improve it.
 */
const SITE = process.env.NEXT_PUBLIC_SITE_SLUG
const API = process.env.API_URL
const KEY = process.env.API_SITE_KEY

export async function POST(req: NextRequest) {
  if (!KEY || !SITE || !API) {
    return new NextResponse(null, { status: 204 })
  }

  let payload: { visit_uuid?: unknown }
  try {
    payload = await req.json()
  } catch {
    return new NextResponse(null, { status: 204 })
  }

  const uuid = typeof payload.visit_uuid === 'string' ? payload.visit_uuid : ''

  // Shape-checked here so a malformed uuid never becomes a path segment.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uuid)) {
    return new NextResponse(null, { status: 204 })
  }

  try {
    await fetch(`${API}/sites/${SITE}/special-offer-visits/${uuid}/claim-click`, {
      method: 'POST',
      headers: {
        'X-Site-Key': KEY,
        Accept: 'application/json',
      },
      // A short budget on purpose: the browser is already navigating away, and
      // a slow API must not hold this route open behind it.
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    /* tracking never surfaces an error to a visitor */
  }

  return new NextResponse(null, { status: 204 })
}
