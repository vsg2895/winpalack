'use client'

import { useSyncExternalStore } from 'react'
import Link from 'next/link'
import { CONSENT_STORAGE_KEY as STORAGE_KEY, CONSENT_VERSION } from '@/lib/consent'
import { updateAnalyticsConsent } from '@/lib/ga'

// Persisted consent record: key and version live in lib/consent.ts, because
// ConsentModeScript reads the same record before gtag.js loads.

type Choice = 'all' | 'necessary'

// A tiny external store lets the banner reflect persisted consent without
// running setState inside an effect (and without a hydration mismatch).
const listeners = new Set<() => void>()

// When true the banner is shown even if consent already exists — set by the
// footer "Cookie settings" link so visitors can review or withdraw consent.
let forced = false

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange)
  return () => listeners.delete(onChange)
}

// Global Privacy Control: the browser-level "do not sell or share" signal. The
// Privacy Policy says it is honoured as an opt-out, and nothing read it — so a
// visitor who had already said no was still asked, with Accept All on offer.
// It stands in for a "necessary only" answer until the visitor gives one
// themselves; reopening the banner from the footer still lets them choose.
function gpcOptOut(): boolean {
  return (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true
}

// true ⇒ show the banner (first visit, consent version changed, or reopened).
function shouldShow(): boolean {
  if (forced) return true
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return !gpcOptOut()
    const parsed = JSON.parse(raw) as { v?: number }
    return parsed?.v !== CONSENT_VERSION
  } catch {
    return true
  }
}

// On the server the banner never renders — it's a client-only, first-visit UI.
function shouldShowServer(): boolean {
  return false
}

function recordConsent(choice: Choice): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ choice, v: CONSENT_VERSION, ts: Date.now() }))
    // Mirror the choice into a first-party cookie so the server/analytics can read it.
    // `Secure` on https — every live domain — so the record of a visitor's
    // choice never travels over plain http; omitted on a plain-http dev server,
    // where some browsers refuse to set a Secure cookie at all.
    const secure = location.protocol === 'https:' ? '; Secure' : ''
    document.cookie = `cookie_consent=${choice}; path=/; max-age=31536000; SameSite=Lax${secure}`
  } catch {
    /* storage unavailable — still dismiss for this session */
  }
  // Outside the try: a choice made with storage blocked still applies to this page.
  updateAnalyticsConsent(choice === 'all')
  forced = false
  listeners.forEach((notify) => notify())
}

/** Reopen the consent banner — used by the footer "Cookie settings" link. */
/**
 * The visitor's current answer, or null if they have not given one.
 *
 * Exported so that anything consent-gated reads the SAME record the banner
 * writes, rather than parsing localStorage itself and drifting from it the
 * first time CONSENT_VERSION is bumped.
 *
 * GPC is treated as a standing "necessary only": the Privacy Policy says the
 * signal is honoured as an opt-out, so a browser sending it never counts as
 * having accepted, even before the banner is answered.
 */
export function consentChoice(): Choice | null {
  try {
    if (gpcOptOut()) {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return 'necessary'
      const parsed = JSON.parse(raw) as { choice?: Choice; v?: number }
      return parsed?.v === CONSENT_VERSION ? (parsed.choice ?? 'necessary') : 'necessary'
    }

    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { choice?: Choice; v?: number }
    return parsed?.v === CONSENT_VERSION ? (parsed.choice ?? null) : null
  } catch {
    // Storage blocked: treat as "no consent given", never as acceptance.
    return null
  }
}

/** Run `cb` whenever the recorded choice changes. Returns an unsubscribe. */
export function onConsentChange(cb: () => void): () => void {
  return subscribe(cb)
}

export function openCookieSettings(): void {
  forced = true
  listeners.forEach((notify) => notify())
}

/**
 * What the visitor chose, or null if they have not chosen yet (or chose under an
 * older CONSENT_VERSION, which counts as "not chosen" — the banner re-prompts
 * them, so nothing may be granted on the strength of the stale record).
 *
 * Read by the analytics bridge. Deliberately a separate export from the banner's
 * own `shouldShow` snapshot: "show the banner" and "what did they consent to"
 * are different questions, and conflating them is how a reopened banner would
 * look like a withdrawal of consent.
 */
export function getConsentChoice(): Choice | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { choice?: Choice; v?: number }
    if (parsed?.v !== CONSENT_VERSION) return null

    return parsed.choice === 'all' || parsed.choice === 'necessary' ? parsed.choice : null
  } catch {
    // Storage blocked (private mode, cookies disabled). No record means no
    // consent — the safe direction.
    return null
  }
}

/**
 * Subscribe to consent changes, reusing the banner's existing listener set so a
 * click on "Accept All" reaches analytics in the same tick it reaches the UI.
 * That is what makes mid-session consent work without a page reload.
 */
export function subscribeToConsent(onChange: () => void): () => void {
  return subscribe(onChange)
}

export default function CookieConsent() {
  const visible = useSyncExternalStore(subscribe, shouldShow, shouldShowServer)

  if (!visible) return null

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-desc"
      className="fixed inset-x-0 bottom-0 z-50 p-1.5 sm:p-2"
    >
      <div className="mx-auto max-w-md rounded-2xl border border-emerald-100 bg-white p-2.5 shadow-2xl sm:flex sm:items-center sm:gap-3">
        <div className="min-w-0">
          {/* SHORT BY DEFAULT — and nothing is withheld by it.
              The whole disclosure is still in the HTML, one tap away in the
              <details> below: what is recorded when a bonus page is opened,
              what it is for, and the right to object or have it deleted. It
              used to run as four or five lines of prose inside the banner,
              which on a phone covered a third of the screen and was scrolled
              past rather than read — a notice nobody finishes is not consent.
              AS SMALL AS IT GOES, on every screen as well as short: max-w-md,
              p-2.5, 12px title, 11px body, a 28px disclosure row and a 32px
              button row, so on a phone it is a thin band along the bottom edge
              rather than a third of the page. 32px and 28px ARE THE FLOOR —
              still over the 24px WCAG 2.5.8 minimum, already well under the
              44px these started at. Anything smaller stops being tappable, so
              shrink the words into the <details> instead, never these.
              The heading is a <b> INSIDE the description, not a row of its
              own — it keeps id="cookie-consent-title", so aria-labelledby
              still names it, and the banner loses a whole line.
              THIS site is the one that actually loads Google Analytics, and
              only after "Accept All" (Consent Mode — see ConsentModeScript),
              so the short line names analytics where its siblings say only
              "no advertising cookies". If GA ever loads with storage granted
              before a choice again, this text must change too. */}
          <p id="cookie-consent-desc" className="text-[11px] leading-snug text-zinc-600">
            <b id="cookie-consent-title" className="font-bold text-zinc-900">We value your privacy.</b>{' '}
            One essential cookie remembers your choice. Analytics cookies only if you accept them. No
            advertising cookies.{' '}
            <Link href="/cookie-policy" className="font-semibold text-emerald-600 underline hover:text-emerald-700">
              Cookie Policy
            </Link>
          </p>
          <details className="text-[11px] text-zinc-600">
            <summary className="inline-flex min-h-7 cursor-pointer items-center font-semibold">
              What we collect
            </summary>
            <p className="pb-0.5 leading-relaxed">
              When you open a bonus page we record the network address your device connects from and look
              up which country it is in — we do this for every visit, to understand where our visitors are
              and to detect fraud, and you can object or ask us to delete it. Accepting also loads Google
              Analytics, which sets its own cookies to measure how the site is used; rejecting leaves it
              switched off. Operators you visit through our links set their own cookies.
            </p>
          </details>
        </div>
        <div className="mt-2 flex shrink-0 gap-2 sm:mt-0">
          <button
            type="button"
            onClick={() => recordConsent('necessary')}
            className="inline-flex min-h-8 items-center justify-center rounded-lg border border-zinc-300 px-2.5 py-1 text-[11px] font-semibold text-zinc-700 transition-colors hover:bg-zinc-100"
          >
            Reject Non-Essential
          </button>
          <button
            type="button"
            onClick={() => recordConsent('all')}
            className="inline-flex min-h-8 items-center justify-center rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-emerald-700"
          >
            Accept All
          </button>
        </div>
      </div>
    </div>
  )
}
