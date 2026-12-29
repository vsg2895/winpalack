'use client'

import { useEffect } from 'react'

/**
 * Records a Claim press that happens on a LIST rather than on an offer's own
 * page — the home page, `/special-offers`, `/bonuses/<type>` and a casino's
 * page all carry the same button.
 *
 * RENDERS NOTHING, PREVENTS NOTHING, AWAITS NOTHING. Mounted once from the
 * root layout, so every page is covered without any of them becoming a client
 * component — which is what would cost them their place in the initial HTML,
 * and SEO is the product here.
 *
 * ── HOW IT KNOWS WHICH OFFER ────────────────────────────────────────────────
 *
 * By `data-offer-id` on the link itself, written where the offer is already in
 * scope (each site's `SpecialOfferCard`, and the few bespoke bonus components
 * that render their own button). It is NOT derived from the href: an affiliate
 * URL belongs to the CASINO, so several offers share one and the press could
 * not be attributed.
 *
 * ── WHY THE TWO TRACKERS CANNOT DOUBLE-COUNT ────────────────────────────────
 *
 * They own disjoint sets of links, decided by one attribute:
 *
 *   `a[rel~="sponsored"]` WITHOUT data-offer-id  → OfferVisitTracker (phase 3).
 *       That is the offer page's own Claim button, and it is addressed by the
 *       visit uuid that page already holds.
 *
 *   `a[rel~="sponsored"]` WITH data-offer-id     → this file.
 *       A card, anywhere, including the "More offers" cards at the bottom of
 *       an offer page — which OfferVisitTracker used to attribute to the offer
 *       being read, counting a press on one offer against another.
 *
 * Both are mounted on an offer page and neither sees the other's links.
 *
 * ── GLOBAL PRIVACY CONTROL ──────────────────────────────────────────────────
 *
 * Honoured, exactly as in OfferVisitTracker: a browser sending GPC has made an
 * explicit, machine-readable "do not track me" statement, and the Privacy
 * Policy promises it is respected. Remove this only together with that promise.
 */
const ENDPOINT = '/api/offer-visit/listing-claim'

export default function ClaimClickTracker() {
  useEffect(() => {
    if ((navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true) {
      return
    }

    function onClick(event: MouseEvent): void {
      const target = event.target
      if (!(target instanceof Element)) return

      const link = target.closest('a[rel~="sponsored"][data-offer-id]')
      if (link === null) return

      const raw = link.getAttribute('data-offer-id')
      const offerId = Number(raw)
      if (!Number.isInteger(offerId) || offerId < 1) return

      const body = JSON.stringify({
        special_offer_id: offerId,
        page_url: window.location.href,
      })

      /*
       * sendBeacon, not fetch: the browser is navigating away, and a beacon is
       * the one request the platform promises to finish anyway. `keepalive` is
       * the fallback where it is missing. Nothing is awaited and nothing is
       * prevented — a tracker that can delay a click on the operator's link is
       * worth less than no tracker.
       */
      try {
        if (typeof navigator.sendBeacon === 'function') {
          navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }))
          return
        }
      } catch {
        /* fall through to fetch */
      }

      try {
        void fetch(ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          keepalive: true,
        }).catch(() => undefined)
      } catch {
        /* never surfaces */
      }
    }

    // Capture phase, so a handler that stops propagation on the link cannot
    // hide the press from this.
    document.addEventListener('click', onClick, true)

    return () => document.removeEventListener('click', onClick, true)
  }, [])

  return null
}
