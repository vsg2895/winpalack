'use client'

import { useEffect, useId, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import MenuItemIcon from '@/components/MenuItemIcon'
import {
  FOOTER_NAV_LINK,
  FOOTER_NAV_LINK_OPEN,
  FOOTER_NAV_SUBLINK,
  FOOTER_NAV_SUBLINK_ALL,
} from '@/constants/footerNav'

export interface FooterBonusMenuItem {
  slug: string
  name: string
  /** The category's icon, already resolved to a full URL. Null falls back to a dot. */
  icon?: string | null
}

/**
 * The Bonus group in the footer — an inline disclosure, not a floating panel.
 *
 * ── Why this is NOT the header's dropdown ───────────────────────────────────
 *
 * The header's BonusMenu is absolutely positioned: it floats over the page
 * because a sticky bar has no room to grow and pushing the page down on every
 * hover would be intolerable.
 *
 * A footer has the opposite constraint. It is the end of the document, there is
 * nothing below it to obscure, and a panel floating over the links above it
 * covers the very list the reader is using. So this one expands IN FLOW: the
 * categories appear directly beneath "Bonus" and the remaining links — Categories,
 * Countries, Forum, News, Guides — move down to make room, exactly as a reader
 * expects an accordion to behave.
 *
 * That also removes the whole class of positioning bugs the header version
 * needed comments about: no containing block, no backdrop-filter interaction, no
 * viewport-edge clamping.
 */
export default function FooterBonusMenu({
  label,
  href,
  allLabel,
  items,
  /**
   * Where each item in the list points, minus the slug.
   *
   * The dropdown itself has nothing to do with bonuses — it is a parent link
   * plus an ordered list of children — so the one thing that WAS bonus-specific
   * is a prop. `/casinos` now uses the same component for its casino
   * categories, and the two menus cannot drift apart in behaviour, keyboard
   * handling or styling because there is only one of them.
   *
   * Defaulted, so the bonus call sites did not have to change.
   */
  itemBasePath = '/bonuses',
}: {
  label: string
  /** The parent's own destination — the full offers listing. */
  href: string
  allLabel: string
  items: FooterBonusMenuItem[]
  itemBasePath?: string
}) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  // useId is stable across server and client render; a Math.random() id was
  // a guaranteed hydration mismatch on aria-controls.
  const panelId = `footer-bonus-${useId()}`

  // Collapse on navigation: an expanded group left open across a page change
  // pushes the footer's other links down for no reason the reader remembers.
  useEffect(() => setOpen(false), [pathname])

  // No category has a visible offer, so there is no bonus content to send a
  // reader to. The entry comes out of the footer entirely rather than becoming
  // a link to an empty listing — the header does the same.
  if (items.length === 0) return null

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        /* The SAME row as a plain footer link — see constants/footerNav.ts.
           It used to be `py-3 -my-3`, which collapsed its layout box to the
           text line and made this group sit closer to its neighbour than any
           other pair in the column. */
        className={open ? FOOTER_NAV_LINK_OPEN : FOOTER_NAV_LINK}
      >
        {label}
        <svg
          viewBox="0 0 20 20"
          aria-hidden
          className={`h-4 w-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          fill="none" stroke="currentColor" strokeWidth="2.25"
        >
          <path d="M6 8l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {/*
        In flow, so the links below shift down rather than being covered.

        Rendered only while open rather than hidden with CSS: a collapsed group
        should not put its children in the tab order or the accessibility tree,
        and there is no height animation here that would need the element to
        exist first.

        The left border and indent are what say "these belong to Bonus" now that
        the panel no longer floats — without them the categories read as six more
        top-level footer links.
      */}
      {open && (
        <ul
          id={panelId}
          role="list"
          /* No gap and no top margin: every row carries its own 44px height, so
             the children keep the column's one rhythm. The border and indent
             are what say "these belong to the group". */
          className="flex flex-col border-l-2 border-emerald-100 pl-3"
        >
          <li>
            {/* The parent's own page stays reachable — a disclosure that
                swallows its parent link loses the "all of them" page. */}
            <Link href={href} className={FOOTER_NAV_SUBLINK_ALL}>
              {allLabel}
            </Link>
          </li>

          {items.map((item) => (
            <li key={item.slug}>
              <Link href={`${itemBasePath}/${item.slug}`} className={FOOTER_NAV_SUBLINK}>
                {/* The category's icon, as on the category chips; the smaller
                    footer dot when there is none. */}
                <MenuItemIcon icon={item.icon} dotClassName="h-1 w-1 opacity-50" />
                {item.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}
