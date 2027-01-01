import Link from 'next/link'
import type { Facet, FacetKey } from '@shared/types/facet'

/**
 * The profile filters on a casino LISTING — currency and game provider.
 *
 * ── Why these two, and why not on the home page ─────────────────────────────
 *
 * They come off the operator profile (`casino_details`), the same sheet the
 * casino page prints as "<name> in detail". A reader who cares which currencies
 * an operator banks in, or whose games it runs, is reading a CATALOGUE — so the
 * controls belong on /casinos and on a category page, which is the same
 * catalogue narrowed to one kind, and nowhere else. The home page is an
 * editorial selection, not a catalogue, and a filter there would promise a
 * search of a list that is already a short one.
 *
 * `LISTING_FACETS` is the allowlist and the one place to change it: the API
 * also publishes `licence` and `payment_method`, and either becomes a third
 * dropdown on every site by adding its key below.
 *
 * ── A facet with no values never arrives ────────────────────────────────────
 *
 * The API omits it (CasinoFacetService), so this component renders nothing at
 * all until the profiles carry the data, and renders one dropdown rather than
 * two when only one of them does. Nothing has to be switched on later, and a
 * visitor is never shown a control whose every choice returns an empty page.
 * That rule now holds INSIDE a category too — the values are counted over that
 * category's casinos, not the whole site.
 *
 * ── A <details>, not a client component ─────────────────────────────────────
 *
 * Every option is a real <Link> in the server-rendered HTML, so the filter
 * works with no JavaScript, costs no hydration, and a crawler reads the whole
 * option list. The only behaviour is open/close, which `<details>` already has
 * — the same CSS-only technique the FAQ accordions and bonus tabs use across
 * the network.
 *
 * The trade is honest: two panels can be open at once, and clicking the page
 * does not close one. For a two-control filter that is cheaper than shipping a
 * client bundle to every listing page on 31 sites.
 */

/** Which facets a listing offers, in this order. The one place to change it. */
export const LISTING_FACETS: FacetKey[] = ['currency', 'provider']

export default function CasinoFilters({
  facets,
  selected,
  basePath,
  carry = {},
  className = '',
  triggerClassName = 'flex min-h-11 w-full items-center justify-between gap-2 rounded-full border border-line bg-paper px-4 py-2 text-sm font-semibold text-ink',
  panelClassName = 'absolute left-0 z-30 mt-2 max-h-80 w-full min-w-[14rem] overflow-y-auto rounded-2xl border border-line bg-paper p-1.5 shadow-lg',
  itemClassName = 'text-ink-soft',
  activeItemClassName = 'bg-brand/10 font-semibold text-brand',
}: {
  /** Straight from `/casinos/facets`; anything outside LISTING_FACETS is ignored. */
  facets: Facet[]
  /** facet key => the value in force, as the SERVER resolved it. */
  selected: Record<string, string | undefined>
  /** The listing this filters: `/casinos`, or `/categories/<slug>`. */
  basePath: string
  /**
   * Query parameters that must survive a filter change — `country` today.
   *
   * `page` is deliberately NOT carried: narrowing the list rebuilds it, so
   * page 4 of the old list is not page 4 of the new one and is usually past its
   * end. Every option therefore lands on page 1.
   */
  carry?: Record<string, string | undefined>
  className?: string
  /**
   * The four class hooks exist for winpalack, idevaffiliation and
   * site-template, which predate the theme tokens the defaults use and style
   * from the plain Tailwind palette. The other 29 sites pass none of them and
   * get their own look from their own tokens — the same arrangement
   * NavDropdown uses.
   */
  triggerClassName?: string
  panelClassName?: string
  itemClassName?: string
  activeItemClassName?: string
}) {
  const offered = LISTING_FACETS.map((key) => facets.find((f) => f.facet === key)).filter(
    (f): f is Facet => f !== undefined && f.values.length > 0,
  )

  if (offered.length === 0) return null

  /** This listing's URL with one facet set, cleared, and everything else kept. */
  function hrefFor(facet: string, value: string | null): string {
    const params = new URLSearchParams()
    for (const [key, val] of Object.entries(carry)) if (val) params.set(key, val)
    for (const other of offered) {
      if (other.facet === facet) continue
      const val = selected[other.facet]
      if (val) params.set(other.facet, val)
    }
    if (value !== null) params.set(facet, value)
    const query = params.toString()
    return query === '' ? basePath : `${basePath}?${query}`
  }

  return (
    <div className={`flex flex-wrap items-start gap-2 ${className}`}>
      {offered.map((facet) => {
        const current = selected[facet.facet]
        const chosen = current ? facet.values.find((v) => v.value === current) : undefined

        return (
          <details key={facet.facet} className="group relative w-full sm:w-auto sm:min-w-[13rem]">
            <summary className={`${triggerClassName} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
              <span className="truncate">
                {/* The label names the filter when nothing is chosen and the
                    CHOICE when something is, so the control states the page's
                    own state rather than making the reader open it to find out. */}
                {chosen ? `${facet.label}: ${chosen.label}` : `All ${facet.label.toLowerCase()}s`}
              </span>
              <span aria-hidden className="shrink-0 transition-transform group-open:rotate-180">▾</span>
            </summary>

            <div className={panelClassName}>
              <ul role="list">
                <li>
                  <Link
                    href={hrefFor(facet.facet, null)}
                    className={`flex min-h-11 items-center rounded-xl px-3 text-sm ${
                      chosen ? itemClassName : activeItemClassName
                    }`}
                  >
                    All {facet.label.toLowerCase()}s
                  </Link>
                </li>
                {facet.values.map((v) => (
                  <li key={v.value}>
                    <Link
                      href={hrefFor(facet.facet, v.value)}
                      className={`flex min-h-11 items-center justify-between gap-3 rounded-xl px-3 text-sm ${
                        v.value === current ? activeItemClassName : itemClassName
                      }`}
                    >
                      <span className="truncate">{v.label}</span>
                      {/* The count is why a choice is never a dead end: the API
                          omits any value no casino here holds, so every number
                          below is at least 1. */}
                      <span className="shrink-0 tabular-nums opacity-60">{v.count}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </details>
        )
      })}
    </div>
  )
}
