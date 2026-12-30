import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getSpecialOffer } from '@/lib/api'
import { buildBreadcrumbSchema, buildWebPageSchema, breadcrumbIdFor, jsonLdScript, SHARE_IMAGES } from '@/lib/seo'
import { resolveImageUrl, PAGE_WIDE_IMAGE_SIZES } from '@/lib/images'
import BonusTerms from '@/components/BonusTerms'
import { COPY } from '@/constants/copy'
import { SITE_URL } from '@/lib/config'
import { offerClaimHref } from '@/lib/affiliate'
import AffiliateNote from '@/components/AffiliateNote'
import { fitDescription, fitTitle, withoutBrandSuffix } from '@/lib/seo/meta'
import OfferVisitTracker from '@/components/OfferVisitTracker'

const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME ?? ''

type Props = { params: Promise<{ slug: string }> }

/*
 * Every slug renders on its first request and is then served from the ISR
 * cache, revalidated by its fetch tags (SEO audit O1). An EMPTY list on
 * purpose: nothing is built ahead, so the build never depends on the API, and
 * the route's shape cannot change with the data.
 *
 * This used to be impossible: the root layout read the session cookie for the
 * header's account control, a static render may not touch cookies, and an
 * empty list here 500'd every slug (how /special-offers/[slug] once broke).
 * The account control now asks /api/forum/me from the browser, so nothing in
 * the layout or this page reads a request-time API. Keep it that way: a
 * cookies(), headers() or searchParams read in this route brings the 500 back.
 */
export function generateStaticParams(): Array<{ slug: string }> {
  return []
}

/**
 * The offer's own prose, as plain text — the only field on an offer that is
 * written per offer AND per nothing else.
 *
 * Measured on live data before this existed: 18 of 29 offers carry no
 * `bonuses` value, and `bonuses` is a column on the global `special_offers`
 * row — identical across all eight domains, with only 8 distinct values across
 * 29 offers. Composed from it, every thin offer's meta description came out as
 * its title plus one sentence repeated on every sibling page. `description` is
 * where an editor actually writes, so it goes first.
 */
function plainDescription(html: string | null | undefined): string {
  return (html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  try {
    const { data: offer } = await getSpecialOffer(slug)
    const title = offer.title
    /*
     * The written description first; the `bonuses` composition only as a
     * fallback for an offer nobody has written up yet — which is a content gap
     * this file cannot close, not something to paper over with a longer
     * boilerplate sentence. See plainDescription() above for the measurements.
     */
    const prose = plainDescription(offer.description)
    const description = prose !== ''
      ? fitDescription(prose)
      : offer.bonuses
        ? `${offer.bonuses} — ${COPY.specialOffers.offerMetaSuffix}`
        : `${offer.title} — ${COPY.specialOffers.offerMetaSuffix}`
    // Admin-resolved SEO. Null unless a site pattern or a per-record override
    // exists, so the composed wording above remains the default.
    const seo = offer.seo
    const finalTitle = seo?.title ? withoutBrandSuffix(seo.title) : title
    /*
     * PRECEDENCE, and the reason it is not simply `seo?.description ?? …`:
     *
     *   1. a per-record override someone typed for THIS offer;
     *   2. the offer's own written prose;
     *   3. the site's SEO pattern;
     *   4. the composed `bonuses` line.
     *
     * The pattern used to sit at (1) because the API hands back a finished
     * string either way. It renders one sentence with the title substituted in,
     * so all 29 offers carried "Wagering, minimum deposit and withdrawal caps
     * for <title>, written out before you claim." — differing only by a few
     * words of title, on pages that are already thin. `description_from_record`
     * is what lets a real override keep winning while the pattern drops below
     * the prose.
     */
    const finalDescription = seo?.description_from_record === true && seo.description
      ? seo.description
      : prose !== ''
        ? description
        : (seo?.description ?? description)

    return {
      // Fitted to what a results page shows (lib/seo/meta.ts).
      title: fitTitle(finalTitle),
      description: fitDescription(finalDescription),
      alternates: { canonical: seo?.canonical_url ?? `/special-offers/${slug}` },
      openGraph: {
        type: 'article',
        url: `/special-offers/${slug}`,
        siteName: SITE_NAME,
        title: finalTitle,
        description: finalDescription,
        images: SHARE_IMAGES,
      },
      // Two independent reasons to stay out of the index, and INACTIVE WINS.
      // A hidden offer stays reachable by direct link so it can be reviewed,
      // but it must never be indexed — it is already absent from every listing
      // and from the sitemap, and this stops a crawler that finds the URL some
      // other way from indexing it. `follow: false` there is deliberate and
      // stricter than the editorial noindex below, which keeps follow so the
      // page still passes link equity.
      /*
       * INDEXABILITY, in two distinct gates.
       *
       * `!active` is the hard one: the offer is withdrawn, the page exists only
       * so an old link does not 404, and `follow: false` keeps it from passing
       * anything onward.
       *
       * `is_indexable` is the editorial one (SpecialOffer::isIndexable): true
       * unless an admin set noindex on this offer. Every other offer page is
       * indexed. `follow` stays true on a noindexed one: its casino and
       * category links are still worth following.
       *
       * The same flag filters the sitemap, so the two can never disagree.
       *
       * An EXPIRED offer joins the editorial gate. It is already gone from
       * every listing and from the sitemap (`claimable()` on the server), and
       * its page says so in a banner; left `index`, it stayed in search as a
       * bonus nobody can claim. `follow` stays: the casino is still worth a link.
       */
      ...(!offer.active
        ? { robots: { index: false, follow: false } }
        : offer.is_indexable === false || offer.terms?.expired === true
          ? { robots: { index: false, follow: true } }
          : {}),
    }
  } catch {
    return { title: COPY.errors.notFound }
  }
}

export default async function SpecialOfferDetailPage({ params }: Props) {
  const { slug } = await params

  let offer
  try {
    offer = (await getSpecialOffer(slug)).data
  } catch {
    notFound()
  }

  const banner = resolveImageUrl(offer.banner_image ?? offer.image_path)
  // EVERY bonus type carries a Claim. It used to be the Special Offers type
  // alone, which meant a Free Spins or Cashback bonus with a perfectly good
  // link rendered no way to take it. Where the button GOES is decided below:
  // the offer's own link when it has one, else the offer's page, where the
  // terms and the operator are.
  const claimable = true
  const pageUrl = `${SITE_URL}/special-offers/${slug}`
  const breadcrumb = buildBreadcrumbSchema(
    [
      { name: 'Home', url: SITE_URL },
      { name: 'Special Offers', url: `${SITE_URL}/special-offers` },
      { name: offer.title, url: pageUrl },
    ],
    pageUrl,
  )
  /*
   * `Offer`, and deliberately NOT `SpecialAnnouncement`.
   *
   * SpecialAnnouncement is scoped to public-health and emergency notices;
   * applying it to a casino bonus is schema misuse that risks a manual action
   * rather than a rich result. `Offer` is the type that describes a promotion.
   *
   * ONLY FIELDS WE ACTUALLY HOLD. No `price`, no `priceCurrency`, no
   * `availabilityEnds` — this API exposes none of them, and an Offer carrying
   * an invented figure is worse than no Offer at all. Every optional key is
   * omitted rather than emitted empty, for the same reason the casino Review
   * schema omits an author it cannot name.
   */
  const offerProse = plainDescription(offer.description)
  const offerSchema = {
    '@context': 'https://schema.org',
    '@type': 'Offer',
    name: offer.title,
    url: pageUrl,
    /*
     * One description, from whichever field has something to say. `bonuses` is
     * NOT given a property of its own: it reads like "100% up to €500", and the
     * Offer properties that take a figure (`price`, `eligibleTransactionVolume`)
     * expect a number or a PriceSpecification, not a human sentence. Forcing it
     * into one would be the same misuse this block avoided by not reaching for
     * SpecialAnnouncement.
     */
    ...(offerProse !== ''
      ? { description: offerProse }
      : offer.bonuses
        ? { description: offer.bonuses }
        : {}),
    ...(offer.casino?.name
      ? { offeredBy: { '@type': 'Organization', name: offer.casino.name } }
      : {}),
    ...(offer.bonus_category_name ? { category: offer.bonus_category_name } : {}),
  }

  const graph = [
    buildWebPageSchema({
      name: offer.title,
      url: pageUrl,
      // The prose, same as the meta description, rather than the shared
      // `bonuses` line that is identical across the network.
      description: offerProse !== '' ? offerProse : (offer.bonuses ?? undefined),
      breadcrumbId: breadcrumbIdFor(pageUrl),
      dateModified: offer.updated_at,
    }),
    breadcrumb,
    offerSchema,
  ]

  /** Nothing to claim when the offer expired or carries no link. */
  const showClaim = !offer.terms?.expired && claimable && !!offer.affiliate_url
  const claimHref = offerClaimHref(offer) ?? undefined

  /**
   * The one line the offer bar carries: the bonus headline where there is one,
   * else the offer's own title. Never both — the bar is a single line on a
   * desktop, and a bar that wraps to three stops being a bar.
   */
  const barLine = offer.bonuses?.trim() || offer.title

  /**
   * A claim button says WHAT IT GIVES, and no more: "Claim 100 Free Spins"
   * (owner's call, 2026-12-19). It can only come from `bonuses`, which is a sentence an
   * editor wrote and not a field with a shape: its first clause, and only
   * while that is short enough to stay on one line inside a button. Anything
   * longer falls back to this site's own standing claim label.
   */
  /**
   * The strings an admin may have rewritten for this site, or for THIS casino
   * on this site.
   *
   * `page_copy` carries only the keys somebody actually overrode, already
   * resolved: the casino's wording over the site's, every token substituted,
   * and the third step already picked by whether this offer has a bonus code.
   * Every `??` below therefore falls back to the sentence this page has always
   * shipped — which is why an unreachable API, an API deployed before this
   * field existed, and "nobody has changed anything" all render identically.
   *
   * It is declared HERE, above the first `??` that reads it, because several
   * of them — the claim label, the line under the button — are computed long
   * before the claim block further down.
   */
  const copy = offer.page_copy

  const bonusHeadline = (offer.bonuses ?? '')
    .split(/[.·|]/)[0]
    // Everything from here on is a CONDITION, not the prize — "for
    // Registration", "on your first deposit" — and it is what pushed the
    // button onto two lines.
    .split(/\s+(?:for|on|upon|after|when|with)\s+/i)[0]
    .trim()
  const claimLabel = bonusHeadline !== '' && bonusHeadline.length <= 28
    ? `Claim ${bonusHeadline}`
    : COPY.specialOffers.claim

  /**
   * The line under the button. Only facts we hold: the mockup's "No deposit"
   * and "takes about 2 minutes" are claims about an operator's signup flow
   * this API cannot support — `min_deposit` null means NOT STATED, which is
   * not the same as none.
   */
  const microcopy = [
    offer.terms?.min_deposit?.trim() ? (copy?.microcopy_deposit ?? `Min deposit ${offer.terms.min_deposit.trim()}`) : null,
    copy?.microcopy_tail ?? 'T&Cs apply · 18+',
  ].filter((p): p is string => p !== null).join(' · ')

  const bonusCode = offer.terms?.bonus_code?.trim() ?? ''

  /** The line above the title: who the offer is from, and what kind it is. */
  const kicker = [offer.casino?.name, offer.bonus_category_name].filter(Boolean).join(' · ')

  /** "Claim it in 3 steps" — written from the operator's name and whether a
      bonus code exists; everything else is true of every offer here. */
  const defaultSteps: Array<{ title: string; body: string }> = [
    {
      title: `Open ${offer.casino?.name ?? 'the casino'}`,
      body: 'Use the button above, so the offer is tied to the account you create.',
    },
    {
      title: 'Register and verify your email',
      body: 'The casino confirms the address before it credits anything.',
    },
    bonusCode !== ''
      ? {
          title: `Enter the code ${bonusCode}`,
          body: 'Add it where the casino asks for a bonus code, before you finish the claim.',
        }
      : {
          title: 'Claim it in your account',
          body: 'The bonus appears in your account once the casino has approved the claim.',
        },
  ]

  const claimHeading = copy?.claim_heading ?? 'Claim it in 3 steps'
  const steps = [
    { title: copy?.step_one_title ?? defaultSteps[0].title, body: copy?.step_one_body ?? defaultSteps[0].body },
    { title: copy?.step_two_title ?? defaultSteps[1].title, body: copy?.step_two_body ?? defaultSteps[1].body },
    { title: copy?.step_three_title ?? defaultSteps[2].title, body: copy?.step_three_body ?? defaultSteps[2].body },
  ]

  /** Whether Key terms has anything to put in it — BonusTerms renders nothing
      when every field is null, and a heading over an empty card reads as terms
      withheld rather than terms the operator never stated. */
  const hasTerms = !!offer.terms && (
    !!offer.terms.wagering_requirement?.trim() ||
    !!offer.terms.min_deposit?.trim() ||
    !!offer.terms.max_cashout?.trim() ||
    !!offer.terms.bonus_code?.trim() ||
    !!offer.terms.terms_url ||
    !!offer.terms.expires_at
  )

  return (
    <>
      {/* Records this visit, but only if the visitor accepted in the
          cookie banner. Renders nothing and never blocks the page. */}
      <OfferVisitTracker specialOfferId={offer.id} />

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(graph) }} />

      {/* ── THE OFFER BAR ──────────────────────────────────────────────────
          Full-bleed, so it sits outside the page measure, and sticky UNDER the
          header rather than at 0: the header is itself sticky at the top of
          the viewport, so a bar pinned to 0 would slide under it and vanish on
          the first scroll. This header is `h-16` below `lg` and `lg:h-20`,
          plus its hairline — hence the two offsets.

          It exists because the hero button scrolls away and this one does
          not. It renders only when there is something to claim. */}
      {showClaim && (
        <div className="sticky top-[65px] z-30 bg-emerald-600 text-white lg:top-[81px]">
          <div className="mx-auto flex max-w-[90rem] items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-8">
            {/* Two lines on a phone, one on a desktop: the headline is an
                editor's sentence and can be any length. */}
            <p className="line-clamp-2 text-sm font-semibold leading-snug sm:truncate">{barLine}</p>
            <a
              href={claimHref}
              target="_blank"
              rel="nofollow sponsored noopener"
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-white px-5 text-sm font-semibold text-emerald-700 transition-colors hover:bg-emerald-50"
            >
              {copy?.sticky_cta ?? 'Claim now'}
            </a>
          </div>
        </div>
      )}

      <main className="px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[90rem]">
          <nav className="mb-6 text-sm text-zinc-400">
            <Link href="/" className="inline-block -mx-1 px-1 py-3 -my-3 hover:text-emerald-600">{copy?.breadcrumb_home ?? 'Home'}</Link> / <Link href="/special-offers" className="inline-block -mx-1 px-1 py-3 -my-3 hover:text-emerald-600">{copy?.breadcrumb_offers ?? 'Special Offers'}</Link> / <span className="text-zinc-600">{offer.title}</span>
          </nav>

          {/* ── HERO ─────────────────────────────────────────────────────────
              TITLE, then the claim, then the artwork (owner's mockup,
              2026-12-18) — the reverse of the order this page carried since
              2026-12-16. A reader arriving from a listing has already seen the
              artwork and comes for the headline and a way to take it.

              NO shared backdrop behind the artwork, as before: the gold ground
              exists to make a GRID of bonus cards read as one set, and a single
              bonus at full width has no set to belong to. */}
          <section className="grid items-center gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
            <div className="min-w-0">
              {kicker && <p className="text-xs font-semibold uppercase tracking-[0.15em] text-zinc-500">{kicker}</p>}

              <h1 className="mt-3 text-3xl font-bold leading-tight text-zinc-900 lg:text-[2.75rem]">{offer.title}</h1>

              {offer.bonuses && (
                <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-lg font-semibold text-emerald-800">{offer.bonuses}</p>
              )}

              {/* An EXPIRED offer keeps its page — the URL stays valid and the
                  terms stay readable — but it must never be presented as
                  claimable. The CTA becomes a plain statement rather than
                  disappearing silently, so a visitor who followed an old link
                  understands why there is nothing to press. */}
              {offer.terms?.expired ? (
                <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">
                  {copy?.expired_note ?? (
                    <>
                      This offer ended
                      {offer.terms.expires_at ? (
                        <> on <time dateTime={offer.terms.expires_at}>{offer.terms.expires_at}</time></>
                      ) : null}
                      . It is no longer available to claim.
                    </>
                  )}{' '}
                  <Link href="/special-offers" className="underline underline-offset-4">
                    {copy?.expired_link ?? 'See current offers'}
                  </Link>
                </p>
              ) : showClaim ? (
                <>
                  <a
                    href={claimHref}
                    target="_blank"
                    rel="nofollow sponsored noopener"
                    className="mt-6 inline-flex min-h-[58px] w-full items-center justify-center gap-2.5 rounded-xl bg-emerald-600 px-8 text-[17px] font-semibold text-white transition-colors hover:bg-emerald-700 sm:w-auto"
                  >
                    {copy?.claim_cta ?? claimLabel}
                    <span aria-hidden>→</span>
                  </a>
                  <p className="mt-2.5 text-[13px] text-zinc-500">{microcopy}</p>
                </>
              ) : copy?.no_link_note ? (
                /* An offer with NO affiliate link renders nothing here by
                    default — the page simply has no button. The note appears only
                    once an editor writes one, so wiring this field cannot put a
                    sentence on a page that never had it. */
                <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">{copy.no_link_note}</p>
              ) : null}

              <p className="mt-5 flex flex-wrap items-center gap-2 text-sm font-medium text-zinc-600">
                <span className="text-amber-500" aria-label={`Rated ${offer.rating} out of 5`}>{'★'.repeat(offer.rating)}{'☆'.repeat(5 - offer.rating)}</span>
                {offer.rating.toFixed(1)}
                {offer.casino && (
                  <>
                    {` · ${copy?.hero_offer_by ?? 'Offer by'} `}
                    <Link href={`/casinos/${offer.casino.slug}`} className="font-semibold text-emerald-700 hover:underline">{offer.casino.name}</Link>
                  </>
                )}
              </p>
            </div>

            {banner && (
              <div className="relative aspect-[16/7] overflow-hidden rounded-2xl">
                <Image
                  src={banner}
                  alt={offer.title}
                  fill
                  sizes={PAGE_WIDE_IMAGE_SIZES}
                  preload
                  fetchPriority="high"
                  className="object-contain object-center"
                />
              </div>
            )}
          </section>

          {/* ── CLAIM IT IN 3 STEPS ──────────────────────────────────────── */}
          {showClaim && (
            <section className="mt-14" aria-labelledby="how-to-claim">
              <h2 id="how-to-claim" className="text-2xl font-bold text-zinc-900 lg:text-3xl">{claimHeading}</h2>
              <ol className="mt-5 grid gap-4 sm:grid-cols-3" role="list">
                {steps.map((step, i) => (
                  <li key={step.title} className="rounded-xl border border-zinc-200 bg-white p-5">
                    <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-base font-semibold text-white">{i + 1}</span>
                    <h3 className="mt-4 text-[17px] font-semibold text-zinc-900">{step.title}</h3>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-zinc-600">{step.body}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {/* ── KEY TERMS ────────────────────────────────────────────────────
              The sticky rail, brought into the column. Beside the prose it was
              read before the sales copy on a phone only because it was first in
              source; the mockup gives it a heading and a place of its own. */}
          {hasTerms && offer.terms && (
            <section className="mt-12" aria-labelledby="key-terms">
              <h2 id="key-terms" className="text-2xl font-bold text-zinc-900 lg:text-3xl">{copy?.terms_heading ?? 'Key terms'}</h2>
              <div className="[&>section]:mt-4 [&>section]:p-5 lg:[&_dl]:grid-cols-4">
                <BonusTerms terms={offer.terms} copy={copy} />
              </div>
            </section>
          )}

          {offer.description && (
            <section className="mt-12" aria-labelledby="about-offer">
              <h2 id="about-offer" className="text-2xl font-bold text-zinc-900 lg:text-3xl">{copy?.about_heading ?? 'About this offer'}</h2>
              <div className="prose prose-zinc mt-4 min-w-0 max-w-[72ch] lg:prose-lg" dangerouslySetInnerHTML={{ __html: offer.description }} />
            </section>
          )}

          {/* The operator link, where the mockup puts it: under the terms, as a
              link rather than the rail's card. */}
          {offer.casino && (
            <p className="mt-10">
              <Link
                href={`/casinos/${offer.casino.slug}`}
                className="-my-3 inline-flex min-h-11 items-center py-3 text-[17px] font-semibold text-emerald-700 underline underline-offset-4 hover:text-emerald-800"
              >
                {copy?.review_link ?? `Read the full ${offer.casino.name} review`}
              </Link>
            </p>
          )}

          {/* The affiliate disclosure CLOSES the page (moved here 2026-12-16).
              Same sentence, same link, still server-rendered into the indexed
              HTML. */}
          <AffiliateNote className="mt-12" note={copy?.footer_note} />
        </div>
      </main>
    </>
  )
}
