import type { Metadata } from 'next'
import Link from 'next/link'
import { verifyEmail } from '@/lib/api'

// Double opt-in verify landing. Confirms the subscriber server-side on load
// (idempotent) and is never indexed.
//
// THIS PAGE SERVES THE WHOLE NETWORK. Every verify email in the network links
// to winpalack.com/verify/{token}, whichever brand sent it, so the subscriber
// arriving here may never have heard of winpalack — the copy names the brand
// they actually signed up to (read from the API) and explains the relationship
// rather than assuming it. Each site keeps its own /verify/[token] page, so
// links in already-sent email still resolve on the domain they were sent from.
export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Email verified',
  robots: { index: false, follow: false },
  // Cleared, not inherited: the layout's defaults are the HOMEPAGE's canonical,
  // og:url and share card. A per-subscriber token URL has none of those.
  alternates: { canonical: null },
  openGraph: null,
  twitter: null,
}

/**
 * Accent panel for this page — THIS site's brand colour, not a shared default.
 */
const ACCENT = '#065f46'

/** The operator. This page is the operator's, so the name is not per-site. */
const OPERATOR = 'Winpalack'

// Focus ring shared by every link, so the page stays keyboard-navigable, and
// transitions are dropped under prefers-reduced-motion.
const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-current'

type Props = { params: Promise<{ token: string }> }

export default async function VerifyPage({ params }: Props) {
  const { token } = await params
  const { ok, status, siteName, bonusEmailExpected } = await verifyEmail(token)

  // The brand to name. Falls back to a neutral phrase rather than to this
  // site's own name: telling a Betpulsehq subscriber their "Winpalack
  // subscription" is confirmed would be wrong, and an unknown token has no
  // brand at all.
  const brand = siteName ?? 'your subscription'
  const hasBrand = siteName !== null

  // The token in this URL is the subscriber's existing subscription token, and
  // the unsubscribe route resolves any of their per-stream tokens — so the
  // opt-out link reuses both rather than minting anything new.
  const unsubscribeHref = `/unsubscribe/${encodeURIComponent(token)}`

  const failed = !ok || status === 'invalid'
  const confirmed = !failed

  return (
    <main className="flex min-h-[70vh] items-center justify-center px-4 py-16">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        <div className="px-8 py-7 text-white" style={{ backgroundColor: ACCENT }}>
          {confirmed && (
            <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
              <span aria-hidden="true">✓</span>{' '}
              {status === 'already_verified' ? 'Already verified' : 'Email verified'}
            </p>
          )}
          <h1 className="text-xl font-bold">
            {failed
              ? 'Something went wrong'
              : bonusEmailExpected
                ? 'Your bonus is on its way'
                : status === 'already_verified'
                  ? 'You’re already confirmed'
                  : '🎉 You’re all set!'}
          </h1>
          <p className="mt-1 text-sm text-white/80">{hasBrand ? siteName : OPERATOR}</p>
        </div>

        <div className="px-8 py-7">
          {failed ? (
            // One state for invalid and expired alike: the API cannot tell them
            // apart, because these tokens carry no lifetime.
            <p className="text-sm leading-relaxed text-zinc-600">
              We couldn’t verify this link. It may be invalid or already replaced by a newer one.
              Please use the link in your most recent email, or subscribe again from the site you
              signed up on.
            </p>
          ) : (
            <>
              <p className="text-sm leading-relaxed text-zinc-600">
                {status === 'already_verified' ? (
                  <>
                    Your{' '}
                    {hasBrand ? (
                      <>
                        <span className="font-semibold text-zinc-900">{brand}</span> subscription
                      </>
                    ) : (
                      'subscription'
                    )}{' '}
                    was already confirmed — there’s nothing more to do.
                  </>
                ) : (
                  <>
                    Your{' '}
                    {hasBrand ? (
                      <>
                        <span className="font-semibold text-zinc-900">{brand}</span> subscription
                      </>
                    ) : (
                      'subscription'
                    )}{' '}
                    is confirmed.
                  </>
                )}
              </p>

              {/* The relationship, stated plainly. A subscriber who signed up on
                  one brand has just landed on another domain, so the page says
                  why before it asks them to do anything here. */}
              <p className="mt-3 text-sm leading-relaxed text-zinc-600">
                {hasBrand ? (
                  <>
                    <span className="font-semibold text-zinc-900">{brand}</span> is part of the{' '}
                    {OPERATOR} network.
                  </>
                ) : (
                  <>This subscription is part of the {OPERATOR} network.</>
                )}{' '}
                You’ll receive exclusive casino offers and free-spin bonuses selected by {OPERATOR}.
              </p>

              {bonusEmailExpected && (
                <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-4">
                  <p className="text-sm font-bold text-amber-900">
                    We’re sending your subscriber bonus now. Don&apos;t see it?
                  </p>
                  <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed text-amber-900">
                    <li>
                      Check your <span className="font-bold">Promotions</span> tab and your{' '}
                      <span className="font-bold">Spam</span> folder — that&apos;s where it usually
                      lands.
                    </li>
                    <li>
                      Search your mailbox for <span className="font-bold">{brand}</span>.
                    </li>
                    <li>
                      Found it in Spam? Mark it <span className="font-bold">Not spam</span> and drag
                      it to your inbox, so future offers reach you.
                    </li>
                    <li>Add us to your contacts so our emails always arrive.</li>
                  </ul>
                </div>
              )}
            </>
          )}

          <Link
            href={confirmed ? '/special-offers' : '/'}
            className={`mt-6 inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 motion-reduce:transition-none ${FOCUS}`}
            style={{ backgroundColor: ACCENT }}
          >
            {confirmed ? `See ${OPERATOR} offers` : `Go to ${OPERATOR}`}
          </Link>

          {confirmed && (
            <>
              <hr className="mt-7 border-zinc-200" />
              <p className="mt-4 text-xs leading-relaxed text-zinc-500">
                18+ only. Gambling can be addictive — play responsibly. You can{' '}
                <Link href={unsubscribeHref} className={`underline ${FOCUS}`}>
                  unsubscribe
                </Link>{' '}
                at any time.
              </p>
            </>
          )}
        </div>
      </div>
    </main>
  )
}
