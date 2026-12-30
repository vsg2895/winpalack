import Link from 'next/link'

/**
 * The one-line affiliate disclosure, linking to the full page.
 *
 * Placed beside the main "Visit" / "Claim" buttons on a casino and an offer
 * page: the reader learns how the site is paid at the moment they could act on
 * a link that pays it, not only from a footer page. Removed from under the
 * category row of the casino lists on the owner's instruction. A server component — the
 * sentence is part of the indexed HTML.
 */
export default function AffiliateNote({ className = '', note }: { className?: string; note?: string }) {
  /*
   * `note` is the admin's `footer_note`, and it replaces the WHOLE sentence,
   * disclosure link included — which is what that field's label says it does
   * on every other site in the network. Left unset, the page keeps the
   * wording below exactly as it has always shipped.
   */
  if (note !== undefined && note !== '') {
    return <p className={`text-xs leading-relaxed text-slate-500 ${className}`}>{note}</p>
  }

  return (
    <p className={`text-xs leading-relaxed text-slate-500 ${className}`}>
      We may earn a commission when you sign up through links on this page, at no cost to you. It never
      changes our ratings.{' '}
      <Link href="/affiliate-disclosure" className="underline underline-offset-2 hover:text-emerald-700">
        Affiliate disclosure
      </Link>
      . 18+ — check that online gambling is legal where you live.
    </p>
  )
}
