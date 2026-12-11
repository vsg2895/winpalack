/**
 * The class lists for the footer's "Explore" column.
 *
 * Shared because the column is built from TWO places — the plain links in
 * `app/layout.tsx` and the disclosure groups in `components/FooterBonusMenu.tsx`
 * — and they drifted apart:
 *
 *   plain link       `inline-flex min-h-11 …`   → a real 44px tall box
 *   disclosure button `py-3 -my-3 …`            → padding, then negative margin,
 *                                                 so the LAYOUT box collapsed to
 *                                                 the text line (~24px)
 *
 * With `lg:gap-3` on the list that produced two different rhythms in one
 * column: 36px between Casinos and Bonuses, 56px between everything else. The
 * reader sees one list and expects one rhythm.
 *
 * ── The rule now ────────────────────────────────────────────────────────────
 *
 * EVERY row is `min-h-11` (44px — the tap-target minimum this project uses
 * everywhere) and the list has NO gap. The row's own height is the rhythm, so:
 *
 *  - every row is the same height, whatever renders it;
 *  - tap targets are contiguous and never overlap. The `-my-*` trick makes
 *    neighbours overlap into each other's gap, and in the overlap the wrong
 *    link wins — which is exactly the sort of thing nobody reports, they just
 *    land on the wrong page;
 *  - the column is 21% shorter than it was (44px per row instead of 56) with
 *    20px of clear space between labels, which is what it needed.
 *
 * `w-full` rather than `min-w-11`: the row spans the column, so the whole strip
 * is clickable instead of just the glyphs. The column is sized by its widest
 * label (`sm:shrink-0`), so this adds no width.
 *
 * One value at every breakpoint on purpose. A touch target does not stop
 * needing to be touch-sized because the viewport got wider — a large screen can
 * still be a tablet — and a rhythm that changes at `lg` is what produced the
 * original inconsistency.
 */
const ROW = 'flex min-h-11 w-full items-center text-sm font-semibold transition-colors lg:text-base'

/** A top-level entry: Casinos, Bonuses, Categories, Countries, Forum, News, Guides. */
export const FOOTER_NAV_LINK = `${ROW} gap-1.5 text-slate-600 hover:text-emerald-700`

/** The same row while its disclosure is open — the label takes the active colour. */
export const FOOTER_NAV_LINK_OPEN = `${ROW} gap-1.5 text-emerald-700`

/** A child of an expanded group, one step lighter than its parent. */
export const FOOTER_NAV_SUBLINK = `${ROW} gap-2 text-slate-500 hover:text-emerald-700`

/** The "All casinos" / "All offers" row that keeps the parent's own page reachable. */
export const FOOTER_NAV_SUBLINK_ALL = `${ROW} gap-2 font-bold text-slate-800 hover:text-emerald-700`
