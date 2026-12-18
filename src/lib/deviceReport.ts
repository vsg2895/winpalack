import type { DeviceReport } from '@shared/types/deviceProfile'

/** The four values the Network Information API defines for `effectiveType`. */
const EFFECTIVE_TYPES = ['slow-2g', '2g', '3g', '4g'] as const

/**
 * What this browser is, for the signup forms to post alongside the address.
 *
 * The server already records WHERE a signup came from (the IP it resolves and
 * the country behind it). This is the other half — WHAT it came from — and
 * almost none of it can be read server-side: screen size, timezone, language
 * list, colour scheme, CPU and memory live in the browser and nowhere else.
 * The User-Agent is the one exception and is NOT collected here; it is a
 * header, forwarded by the route handler as `X-Visitor-UA`.
 *
 * ── EVERY READ IS GUARDED, AND THAT IS NOT PARANOIA ─────────────────────────
 *
 * `navigator.deviceMemory`, `navigator.connection` and `navigator.userAgentData`
 * are Chromium-only; `matchMedia` is absent in some embedded webviews; and in a
 * privacy-hardened browser any of them can throw rather than return undefined.
 * This runs inside a SUBSCRIBE handler, so an exception here would take the
 * signup with it — collecting nothing is always better than losing the address.
 * Hence one try/catch around the whole thing, and `undefined` for anything that
 * is not plainly there.
 *
 * It is also why nothing here is awaited. `getHighEntropyValues()` returns a
 * promise and would put a round trip in front of the submit; the low-entropy
 * `userAgentData` fields are synchronous and enough.
 *
 * ── What is deliberately NOT collected ──────────────────────────────────────
 *
 * No canvas, WebGL, audio or font probing, no persistent device id, nothing
 * written to storage. This describes the browser a person used to subscribe,
 * which they can see in their own settings — it is not an identifier that
 * follows them, and must not become one.
 *
 * The referrer is sent raw and the SERVER strips its query string, because that
 * is where the rule has to live: a site that forgot to strip it would otherwise
 * file an ad click id, or a webmail session token, next to an email address.
 */
export function collectDeviceReport(): DeviceReport | undefined {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return undefined
  }

  try {
    const report: DeviceReport = {}

    // ── Screen and window ────────────────────────────────────────────────
    // Both, because they answer different questions: the screen is the device,
    // the viewport is how much of a page it actually shows. A 1440px phone in
    // a 390px window is a phone.
    if (screen?.width && screen?.height) {
      report.screen_width = screen.width
      report.screen_height = screen.height
    }

    if (window.innerWidth && window.innerHeight) {
      report.viewport_width = window.innerWidth
      report.viewport_height = window.innerHeight
    }

    if (typeof window.devicePixelRatio === 'number') {
      report.pixel_ratio = Math.round(window.devicePixelRatio * 100) / 100
    }

    // ── Hardware ─────────────────────────────────────────────────────────
    // `maxTouchPoints` is the one that catches an iPad: iPadOS reports itself
    // as a Macintosh in the User-Agent, and a non-zero touch count is the only
    // thing that says otherwise.
    if (typeof navigator.maxTouchPoints === 'number') {
      report.touch_points = navigator.maxTouchPoints
    }

    if (typeof navigator.hardwareConcurrency === 'number') {
      report.cpu_cores = navigator.hardwareConcurrency
    }

    // Chromium only, and already rounded to a power of two by the browser —
    // it is a privacy-bucketed hint, not a measurement.
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
    if (typeof memory === 'number') {
      report.memory_gb = memory
    }

    // ── Locale ───────────────────────────────────────────────────────────
    // The whole list in the browser's own order, which says more than the
    // single preferred one: "pl-PL, en-GB" is a Pole who reads English.
    if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
      report.languages = navigator.languages.slice(0, 8)
    } else if (navigator.language) {
      report.languages = [navigator.language]
    }

    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone
    if (timezone) {
      report.timezone = timezone
    }

    // ── Preferences ──────────────────────────────────────────────────────
    if (typeof window.matchMedia === 'function') {
      report.color_scheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
      report.reduced_motion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    }

    // ── Connection (Chromium only) ───────────────────────────────────────
    const connection = (
      navigator as Navigator & {
        connection?: { effectiveType?: string; downlink?: number; rtt?: number; saveData?: boolean }
      }
    ).connection

    if (connection) {
      // `effectiveType` is a plain string on the DOM side. Narrowed against the
      // four values the API actually defines rather than cast: the server
      // drops anything else, so sending an unknown token would be a key that
      // never arrives, and a cast would hide that from the compiler.
      const effective = EFFECTIVE_TYPES.find((t) => t === connection.effectiveType)

      report.connection = {
        ...(effective ? { type: effective } : {}),
        ...(typeof connection.downlink === 'number' ? { downlink: connection.downlink } : {}),
        ...(typeof connection.rtt === 'number' ? { rtt: connection.rtt } : {}),
        ...(typeof connection.saveData === 'boolean' ? { save_data: connection.saveData } : {}),
      }
    }

    // ── User-Agent Client Hints (Chromium only) ──────────────────────────
    // Structured, where the UA string is a guess — so the server prefers these
    // when they are present. Low-entropy fields only: the high-entropy ones
    // need an awaited permission-style call, which has no place in front of a
    // form submit.
    const uaData = (
      navigator as Navigator & {
        userAgentData?: { platform?: string; mobile?: boolean; brands?: { brand: string; version: string }[] }
      }
    ).userAgentData

    if (uaData) {
      if (uaData.platform) report.platform = uaData.platform
      if (typeof uaData.mobile === 'boolean') {
        // Only two answers exist here — there is no tablet bit — so a tablet is
        // left for the server to spot from the User-Agent rather than
        // mislabelled as a phone.
        report.type = uaData.mobile ? 'mobile' : 'desktop'
      }
    }

    // ── Referrer ─────────────────────────────────────────────────────────
    // Raw. The server strips the query string; see the note above on why that
    // rule lives there and not here.
    if (document.referrer) {
      report.referrer = document.referrer
    }

    return Object.keys(report).length > 0 ? report : undefined
  } catch {
    // A signup is worth more than a device profile. Always.
    return undefined
  }
}
