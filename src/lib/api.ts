import type { ApiResponse, PaginatedResponse } from '@shared/types/api'
import type { CasinoWithAttachment } from '@shared/types/casino'
import type { Category } from '@shared/types/category'
import type { Continent, Country } from '@shared/types/country'
import type { PublicCasinoReviewsResponse, PublicReviewFeedResponse } from '@shared/types/casinoReview'
import type { CmsPage } from '@shared/types/cmsPage'
import type { SiteChromeCopy, SpecialOffer, SpecialOfferListingCopy } from '@shared/types/specialOffer'
import type { SocialLink } from '@shared/types/socialLink'
import type { SiteNavigation } from '@shared/types/navItem'
import type { Facet } from '@shared/types/facet'
import type { SiteEditorial, SiteLegalIdentity } from '@shared/types/editorial'
import type { AuthorPage } from '@shared/types/author'
import type { Article } from '@shared/types/article'
import type {
  ForumArticleResponse,
  ForumCategoryResponse,
  ForumIndexResponse,
  ForumKeysetMeta,
} from '@shared/types/community-forum'
import { API_URL } from './config'

const SITE = process.env.NEXT_PUBLIC_SITE_SLUG
const API = API_URL
const KEY = process.env.API_SITE_KEY

if (!KEY) {
  throw new Error('API_SITE_KEY is required (server-side env)')
}

if (!SITE) {
  throw new Error('NEXT_PUBLIC_SITE_SLUG is required')
}

if (!API) {
  throw new Error('API_URL is required')
}

/**
 * A non-2xx answer from the public API, with its status kept.
 *
 * Still an Error with the same message as before, so every existing `catch`
 * behaves exactly as it did; the status is for callers that must tell "this
 * does not exist" (404) apart from "the API is down".
 */
export class ApiError extends Error {
  constructor(
    path: string,
    public readonly status: number,
  ) {
    super(`API ${path} failed: ${status}`)
    this.name = 'ApiError'
  }
}

async function publicFetch<T>(path: string, tags: string[] = []): Promise<T> {
  const res = await fetch(`${API}/sites/${SITE}${path}`, {
    headers: {
      'X-Site-Key': KEY as string,
      Accept: 'application/json',
    },
    next: { revalidate: 3600, tags: [`site:${SITE}`, ...tags] },
  })

  if (!res.ok) {
    throw new ApiError(path, res.status)
  }

  return res.json() as Promise<T>
}

// ── Casinos ──────────────────────────────────────────────────────────────────
export const getCasinos = (): Promise<ApiResponse<CasinoWithAttachment[]>> =>
  publicFetch('/casinos', ['casinos'])

export const getCasino = (slug: string): Promise<ApiResponse<CasinoWithAttachment>> =>
  publicFetch(`/casinos/${slug}`, [`casino:${slug}`])

// ── Sitemap ──────────────────────────────────────────────────────────────────
/** One indexable detail URL: its slug and when its content last changed. */
export interface SitemapEntry {
  slug: string
  updated_at: string | null
}

export interface SitemapArticleEntry extends SitemapEntry {
  type: 'guide' | 'news'
}

export interface SitemapEntries {
  casinos: SitemapEntry[]
  categories: SitemapEntry[]
  offers: SitemapEntry[]
  articles: SitemapArticleEntry[]
  /** Visible authors of this site — /authors/{slug}. */
  authors: SitemapEntry[]
}

/**
 * Every indexable detail URL of this site, already filtered server-side by the
 * rules the pages apply (visibility, attachment, `noindex`, section switches).
 * Whatever the environment's database holds: nothing is listed by hand.
 *
 * Tagged `sitemap`: the backend adds that tag to every revalidation it sends,
 * so an admin change reaches the sitemap without waiting out the hour.
 */
export const getSitemapEntries = (): Promise<ApiResponse<SitemapEntries>> =>
  publicFetch('/sitemap', ['sitemap'])

// ── Categories ───────────────────────────────────────────────────────────────
/**
 * Categories with their per-site casino counts.
 *
 * `country` NESTS the categories inside the country filter: omitted, the counts
 * cover every casino on the site; supplied, they cover only that country's — so
 * the number on a chip always matches what clicking it shows.
 */
export const getCategories = (country?: string): Promise<ApiResponse<Category[]>> =>
  publicFetch(
    country ? `/categories?country=${encodeURIComponent(country)}` : '/categories',
    ['categories'],
  )

export interface CategoryCasinosMeta {
  current_page: number
  last_page: number
  per_page: number
  total: number
}

export interface CategoryWithCasinos {
  category: Category
  casinos: CasinoWithAttachment[]
  meta: CategoryCasinosMeta
}

/**
 * One page of a category's casinos.
 *
 * `perPage` is optional and omitted by default, so the server's own page size
 * applies — which is what every listing here except the home page wants. The
 * home page passes its own size; see app/page.tsx.
 */
export const getCategory = (
  slug: string,
  page = 1,
  country?: string,
  perPage?: number,
  /**
   * Profile filters — `currency`, `provider`, and any other facet key.
   *
   * They narrow the PAGINATED query server-side, which is the whole point: the
   * first attempt at this filtered through /casinos, an unpaginated endpoint,
   * so the whole matching set came back at once and the paginator had to be
   * hidden. A filtered category is still a real category — page 1, 2, 3 of the
   * casinos in it that match.
   */
  filters: Record<string, string | undefined> = {},
): Promise<ApiResponse<CategoryWithCasinos>> =>
  publicFetch(
    `/categories/${slug}?page=${page}` +
      `${country ? `&country=${encodeURIComponent(country)}` : ''}` +
      `${perPage ? `&per_page=${perPage}` : ''}` +
      facetQuery(filters),
    [`category:${slug}`],
  )

/**
 * Selected facets as a query-string tail, `&key=value` each, or ''.
 *
 * Sorted by key so one set of filters is always one string: the fetch cache is
 * keyed by URL, and `?currency=EUR&provider=NetEnt` arriving in the other order
 * would be a second entry for the same page.
 */
function facetQuery(filters: Record<string, string | undefined>): string {
  return Object.entries(filters)
    .filter((entry): entry is [string, string] => Boolean(entry[1]))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `&${key}=${encodeURIComponent(value)}`)
    .join('')
}

/**
 * A fetch that tolerates a 404.
 *
 * The countries and reviews endpoints 404 when the SITE has that feature
 * switched off, which is a normal state rather than an error — so those callers
 * need "not available" instead of a thrown exception.
 */
async function optionalFetch<T>(path: string, tags: string[] = []): Promise<T | null> {
  const res = await fetch(`${API}/sites/${SITE}${path}`, {
    headers: { 'X-Site-Key': KEY as string, Accept: 'application/json' },
    next: { revalidate: 3600, tags: [`site:${SITE}`, ...tags] },
  })

  if (res.status === 404) return null

  if (!res.ok) {
    throw new Error(`API ${path} failed: ${res.status}`)
  }

  return res.json() as Promise<T>
}

// ── Site feature switches ────────────────────────────────────────────────────

export interface SiteFeatures {
  countries_enabled: boolean
  reviews_enabled: boolean
  /** Whether the casino page renders the factual operator profile. */
  operator_profile_enabled: boolean
  /** Whether this site publishes editorial guides. */
  guides_enabled: boolean
  /** Whether this site publishes a /news feed. */
  news_enabled: boolean
  /** Whether this site publishes the Bonus menu and its home-page sections. */
  bonus_enabled: boolean
  /**
   * Whether visitors may register and sign in — /login, /register and the
   * header's account control.
   *
   * SEPARATE from `community_forum_enabled` on purpose: a site can collect
   * members before its discussion board opens. The board implies accounts, so
   * this is already true whenever the board is on.
   */
  accounts_enabled: boolean
  /**
   * Whether the combined reviews feed at /reviews is published.
   *
   * Still named `forum_enabled` because that is the API field and the
   * `site_forums` table behind it — renaming the wire format would be a
   * breaking change to a contract five other sites read. Only the LABEL and the
   * URL moved; /forum now belongs to the community forum, which is gated by
   * `sites.forum_enabled` and is a different feature.
   *
   * The API already ANDs this with `reviews_enabled` — a site that stopped
   * collecting reviews has no feed — so the front end can treat it as the
   * single answer for "does /reviews exist".
   */
  forum_enabled: boolean
  /**
   * The DISCUSSION BOARD at /forum — a separate feature from `forum_enabled`
   * above, which is the reviews feed. Own column, own accounts, own tables.
   */
  community_forum_enabled: boolean
}

/**
 * Which optional surfaces this site publishes.
 *
 * Advisory: the endpoints enforce their own switches, so this only decides what
 * to RENDER — the nav link, the section, the form.
 *
 * Fails CLOSED, unlike hasSpecialOffers() which fails open. The difference is
 * what a wrong guess costs: a missing "Special Offers" link is a cosmetic loss,
 * whereas wrongly showing a reviews form on a site with reviews off would render
 * a form whose every submission 404s. Silence beats a broken control.
 */
export const getSiteFeatures = async (): Promise<SiteFeatures> => {
  try {
    const res = await publicFetch<ApiResponse<SiteFeatures>>('/features', ['features'])
    return res.data
  } catch {
    return {
      countries_enabled: false,
      reviews_enabled: false,
      operator_profile_enabled: false,
      guides_enabled: false,
      news_enabled: false,
      bonus_enabled: false,
      accounts_enabled: false,
      forum_enabled: false,
      community_forum_enabled: false,
    }
  }
}

// ── Countries ────────────────────────────────────────────────────────────────
// The whole grid arrives in ONE response: continents in order, each with its
// countries. Null means this site has the feature switched off.

export const getCountries = (
  // Scopes every COUNT to one category, for the dropdown on /categories/<slug>:
  // there the category is the outer filter, so "Austria 3" has to mean three
  // casinos in THIS category or choosing it lands the visitor on "No casinos".
  // Omitted everywhere else, where the country is the outer filter and the
  // site-wide number is the honest one.
  category?: string,
): Promise<ApiResponse<Continent[]> | null> =>
  optionalFetch(
    `/countries${category ? `?category=${encodeURIComponent(category)}` : ''}`,
    ['countries', ...(category ? [`category:${category}`] : [])],
  )

export interface CountryWithCasinos {
  country: Country
  casinos: CasinoWithAttachment[]
  meta: { current_page: number; last_page: number; per_page: number; total: number }
}

export const getCountry = (
  slug: string,
  page = 1,
): Promise<ApiResponse<CountryWithCasinos> | null> =>
  optionalFetch(`/countries/${slug}?page=${page}`, [`country:${slug}`, 'countries'])

// ── Casino reviews ───────────────────────────────────────────────────────────
// Published reviews only — anything awaiting moderation never reaches the API.
// Null means this site has reviews switched off.

export const getCasinoReviews = (
  casinoSlug: string,
  page = 1,
): Promise<ApiResponse<PublicCasinoReviewsResponse> | null> =>
  optionalFetch(`/casinos/${casinoSlug}/reviews?page=${page}`, ['reviews', `casino:${casinoSlug}`])

/**
 * The forum index: every published review on this site, grouped by casino.
 *
 * Paginates CASINOS rather than reviews, so a page is a set of complete-looking
 * threads instead of an arbitrary slice through unrelated operators.
 *
 * Shares the `reviews` tag with the per-casino endpoint, so publishing a single
 * review in the admin rebuilds both this page and that casino's page from the
 * one invalidation the moderation screen already sends.
 */
export const getReviewFeed = (
  page = 1,
): Promise<ApiResponse<PublicReviewFeedResponse> | null> =>
  optionalFetch(`/reviews?page=${page}`, ['reviews', 'casinos'])

// ── Special Offers ───────────────────────────────────────────────────────────
/**
 * The admin's wording for the /special-offers LISTING page, or `{}`.
 *
 * FAIL-SOFT, unlike publicFetch above, which throws. This is the page's
 * headings, not its content: a listing that 500s because a copy endpoint
 * hiccuped is a worse page than one showing the headings it already ships.
 * `{}` is also what an untouched site returns, so the two are handled by the
 * same `??` at the call site and there is nothing extra to get wrong.
 */
export async function getOfferListingCopy(): Promise<SpecialOfferListingCopy> {
  try {
    const body = await publicFetch<ApiResponse<SpecialOfferListingCopy>>(
      '/special-offers/page-copy',
      ['special-offers'],
    )

    return body.data ?? {}
  } catch {
    return {}
  }
}

/**
 * The admin's wording for the HEADER, NEWSLETTER BAR and FOOTER, or `{}`.
 *
 * Read by the root layout, so it reaches every page on this site — which is
 * why it is its own endpoint and not part of the special-offers payload.
 *
 * FAIL-SOFT, unlike publicFetch above, which throws. These are the strings
 * around the page rather than the page itself: a site whose every route 500s
 * because a copy endpoint hiccuped is far worse than one showing the header it
 * already ships. `{}` is also what an untouched site returns, so "nothing
 * overridden" and "could not reach it" are handled by the same `??` at the
 * call site and there is nothing extra to get wrong.
 */
export async function getSiteCopy(): Promise<SiteChromeCopy> {
  try {
    const body = await publicFetch<ApiResponse<SiteChromeCopy>>('/site-copy', ['site-copy'])

    return body.data ?? {}
  } catch {
    return {}
  }
}

export const getSpecialOffers = (
  category?: string,
  limit?: number,
): Promise<ApiResponse<SpecialOffer[]>> => {
  const params = new URLSearchParams()
  if (category) params.set('category', category)
  if (limit && limit > 0) params.set('limit', String(limit))
  const qs = params.toString()
  return publicFetch(`/special-offers${qs ? `?${qs}` : ''}`, ['special-offers'])
}

export const getSpecialOffer = (slug: string): Promise<ApiResponse<SpecialOffer>> =>
  publicFetch(`/special-offers/${slug}`, [`special-offer:${slug}`])

/**
 * Does this site have at least one visible special offer?
 *
 * Drives the "Special Offers" nav item: with nothing to show, the link would
 * lead to an empty page, so the layout drops it from the header and footer.
 * Asks for a single row and shares the `special-offers` cache tag, so it costs
 * next to nothing and flips back the moment an offer is published.
 *
 * Fails open — a transient API error must not silently strip navigation.
 */
export const hasSpecialOffers = async (): Promise<boolean> => {
  try {
    return (await getSpecialOffers(undefined, 1)).data.length > 0
  } catch {
    return true
  }
}

// ── Social links (footer) ────────────────────────────────────────────────────
export const getSocialLinks = (): Promise<ApiResponse<SocialLink[]>> =>
  publicFetch('/social-links', ['social-links'])

// ── Newsletter unsubscribe (RFC 8058 one-click, token-based) ──────────────────
// Server-side only; never cached. Hits the keyless one-click endpoint, so it
// needs no site key and works no matter which site serves this page — the opaque
// token is the credential. The backend is idempotent (unknown tokens resolve ok).
export const unsubscribe = async (token: string): Promise<boolean> => {
  // API is e.g. http://localhost:8000/api/v1/public → drop the trailing /public.
  const base = API.replace(/\/public\/?$/, '')
  const res = await fetch(`${base}/unsubscribe/${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  })
  return res.ok
}

/**
 * What that unsubscribe token would actually stop — read-only, records nothing.
 *
 * The bonus stream's opt-out is per CASINO: it stops one brand's offers and
 * leaves the newsletter running. This page cannot tell from the token alone,
 * and a page promising "stop receiving these emails" when the button does
 * something narrower is how a reader presses it, keeps hearing from us, and
 * reports the next message as spam instead of pressing it again.
 *
 * Answers the same generic shape for an unknown token, so it reveals nothing,
 * and never throws — the page must still render if the API is unreachable.
 */
export const unsubscribeContext = async (
  token: string,
): Promise<{ scope: 'all' | 'casino'; casino: string | null }> => {
  const generic = { scope: 'all' as const, casino: null }

  try {
    const base = API.replace(/\/public\/?$/, '')
    const res = await fetch(`${base}/unsubscribe/${encodeURIComponent(token)}/context`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    })

    if (!res.ok) return generic

    const json = (await res.json()) as { scope?: string; casino?: string | null }

    return json.scope === 'casino' && json.casino
      ? { scope: 'casino', casino: json.casino }
      : generic
  } catch {
    return generic
  }
}

// ── Newsletter double opt-in verify (token-based) ─────────────────────────────
// Server-side only; never cached. Keyless like unsubscribe — the opaque token is
// the credential, so it works from any site. Marks the subscriber verified; the
// backend is idempotent (unknown/already-verified tokens still resolve ok).
//
// THIS SITE SERVES THE WHOLE NETWORK. Every verify email in the network now
// links here, whichever brand sent it, so the page cannot assume the subscriber
// signed up on winpalack — it reads `site_name` out of the response and names
// that brand instead. See OperatorSetting::verifyUrl() on the API side.

/**
 * Which of the three outcomes to render.
 *
 * There is no 'expired': these tokens carry no lifetime and nothing prunes
 * them, so the API cannot tell an expired link from one that never existed.
 * 'invalid' covers both, and the copy says so.
 */
export type VerifyStatus = 'verified' | 'already_verified' | 'invalid'

export interface VerifyResult {
  /** Whether the request reached the API at all. */
  ok: boolean
  /** What the API made of the token. 'invalid' when the request itself failed. */
  status: VerifyStatus
  /**
   * The brand this subscriber actually signed up to, e.g. 'Betpulsehq'.
   *
   * Null for a token that resolves to nobody — and for a transport failure, so
   * the page never names a site on the strength of a request that did not
   * arrive.
   */
  siteName: string | null
  /** That brand's slug, for links back to it. Null on the same terms. */
  siteSlug: string | null
  /**
   * Whether a bonus email is genuinely on its way to this subscriber.
   *
   * The API returns true ONLY when this click is the one that verified them AND
   * the post-verification promotion is switched on — so the landing page never
   * promises an email that will not arrive, on a second visit or while the
   * feature is disabled.
   */
  bonusEmailExpected: boolean
}

const VERIFY_STATUSES: readonly VerifyStatus[] = ['verified', 'already_verified', 'invalid']

const FAILED: VerifyResult = {
  ok: false,
  status: 'invalid',
  siteName: null,
  siteSlug: null,
  bonusEmailExpected: false,
}

/** Trimmed, or null — an empty string must not be rendered as a brand name. */
const asName = (value: unknown): string | null => {
  const name = typeof value === 'string' ? value.trim() : ''
  return name === '' ? null : name
}

export const verifyEmail = async (token: string): Promise<VerifyResult> => {
  const base = API.replace(/\/public\/?$/, '')
  const res = await fetch(`${base}/verify/${encodeURIComponent(token)}`, {
    method: 'POST',
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  })

  if (!res.ok) return FAILED

  // A body that will not parse must not promise a bonus, or name a site.
  const data = (await res.json().catch(() => ({}))) as {
    status?: unknown
    site_name?: unknown
    site_slug?: unknown
    bonus_email_expected?: unknown
  }

  // An older API, deployed before this field existed, answers no status at all.
  // Fall back to what it does say rather than showing the invalid state to a
  // subscriber whose address was in fact just confirmed.
  const status: VerifyStatus = VERIFY_STATUSES.includes(data.status as VerifyStatus)
    ? (data.status as VerifyStatus)
    : data.bonus_email_expected === true
      ? 'verified'
      : 'already_verified'

  return {
    ok: true,
    status,
    siteName: asName(data.site_name),
    siteSlug: asName(data.site_slug),
    bonusEmailExpected: data.bonus_email_expected === true,
  }
}

/**
 * Confirm a forum member's address.
 *
 * The emailed link lands on /register/verify, which calls this. The signature was
 * computed by Laravel over the API URL AND its query string, so the URL is
 * rebuilt here exactly as it was signed: `expires` then `signature`, nothing
 * added, nothing reordered. Appending so much as a cache-buster would make
 * every confirmation link fail.
 *
 * POST, because the route is POST-only so that a mail client prefetching a
 * GET cannot confirm an address nobody clicked.
 */
export const verifyForumMember = async (
  member: string,
  expires: string,
  signature: string,
): Promise<{ ok: boolean; expired: boolean }> => {
  const id = encodeURIComponent(member)
  const qs = `expires=${encodeURIComponent(expires)}&signature=${encodeURIComponent(signature)}`

  const res = await fetch(`${API}/sites/${SITE}/forum/members/${id}/verify?${qs}`, {
    method: 'POST',
    headers: { 'X-Site-Key': KEY as string, Accept: 'application/json' },
    cache: 'no-store',
  })

  // 403 is what a tampered OR time-expired signature returns, and the two are
  // worth telling apart on screen: one is "ask for a new link", the other is
  // "something is wrong". The API cannot distinguish them, so the page says
  // the recoverable thing.
  return { ok: res.ok, expired: res.status === 403 }
}

/** A discussion a member may post into — the account page's picker. */
export interface ForumDiscussionOption {
  id: number
  title: string
  slug: string
  board: { name: string; slug: string } | null
}

/**
 * Open discussions, for the "which discussion?" picker.
 *
 * Public and cacheable — it is the same list for everybody, and it changes
 * only when an editor opens or locks a discussion. Tagged with the forum so a
 * revalidation clears it.
 */
export const getForumDiscussions = async (): Promise<ForumDiscussionOption[]> => {
  try {
    const res = await fetch(`${API}/sites/${SITE}/forum-discussions`, {
      headers: { 'X-Site-Key': KEY as string, Accept: 'application/json' },
      next: { revalidate: 600, tags: [`site:${SITE}`, 'forum'] },
    })
    if (!res.ok) return []
    const json = (await res.json()) as { data?: ForumDiscussionOption[] }
    return json.data ?? []
  } catch {
    return []
  }
}

// ── CMS / Legal pages (site-scoped, published only) ──────────────────
export const getPage = async (slug: string): Promise<CmsPage | null> => {
  const res = await fetch(`${API}/sites/${SITE}/pages/${slug}`, {
    headers: { 'X-Site-Key': KEY as string, Accept: 'application/json' },
    next: { revalidate: 3600, tags: [`site:${SITE}`, `page:${slug}`] },
  })
  if (res.status === 404) return null
  if (!res.ok) {
    throw new Error(`API /pages/${slug} failed: ${res.status}`)
  }
  const json = (await res.json()) as { data: CmsPage }
  return json.data
}

export type { PaginatedResponse }

// ── Navigation ───────────────────────────────────────────────────────────────

/**
 * This site's header and footer menus, or null when it has none configured.
 *
 * Null is the "fall back to the links in code" signal, and it covers BOTH the
 * "no rows yet" case and an API failure. Fails closed the same way
 * getSiteFeatures() does: a menu is structural, and rendering a header with no
 * links at all would be worse than rendering the built-in ones.
 */
export const getNavigation = async (): Promise<SiteNavigation | null> => {
  try {
    const res = await publicFetch<ApiResponse<SiteNavigation>>('/navigation', ['navigation'])
    const nav = res.data
    return nav.header.length === 0 && nav.footer.length === 0 ? null : nav
  } catch {
    return null
  }
}

// ── Casino facets ────────────────────────────────────────────────────────────

/**
 * Filters this site should render, with their available values.
 *
 * Returns [] on failure rather than throwing: a listing that loses its filters
 * is degraded, one that fails to render is broken.
 */
export const getCasinoFacets = async (category?: string): Promise<Facet[]> => {
  try {
    /*
     * `category` scopes the VALUES to one category, and makes the API drop the
     * Category facet from the answer.
     *
     * Unscoped is right for the whole catalogue and wrong inside a category: it
     * would offer a currency no casino on that page banks in, and the reader
     * who picked it would get an empty list. The counts are the promise this
     * control makes, so they have to be counted over the set it searches.
     */
    const res = await publicFetch<ApiResponse<Facet[]>>(
      `/casinos/facets${category ? `?category=${encodeURIComponent(category)}` : ''}`,
      ['casinos'],
    )
    return res.data
  } catch {
    return []
  }
}

/**
 * Casinos, optionally filtered.
 *
 * With no filters this is the same request `getCasinos()` makes, and hits the
 * same cache entry.
 */
export const getFilteredCasinos = (
  filters: Record<string, string>,
): Promise<ApiResponse<CasinoWithAttachment[]>> => {
  const entries = Object.entries(filters).filter(([, v]) => v !== '')
  const qs = entries.length > 0 ? `?${new URLSearchParams(entries).toString()}` : ''
  return publicFetch(`/casinos${qs}`, ['casinos'])
}

// ── Editorial identity ───────────────────────────────────────────────────────

/**
 * Who stands behind this site's reviews.
 *
 * Fails CLOSED — an unreachable endpoint yields no author rather than a partial
 * byline. Asserting that a named person checked something is exactly the claim
 * that must never be made by accident.
 */
export const getEditorial = async (): Promise<SiteEditorial> => {
  try {
    const res = await publicFetch<ApiResponse<SiteEditorial>>('/editorial', ['editorial'])
    return res.data
  } catch {
    return { author: null, methodology_page_slug: null, legal: EMPTY_LEGAL }
  }
}

/** No identity known: every line that needs one is hidden, nothing is guessed. */
const EMPTY_LEGAL: SiteLegalIdentity = {
  legal_entity_name: null,
  registered_address: null,
  company_number: null,
  governing_law: null,
  contact_email: null,
  support_email: null,
  privacy_email: null,
  analytics_provider: null,
}

// ── Authors ──────────────────────────────────────────────────────────────────

/**
 * A visible author's profile and the work they signed, or null when there is
 * no such author on this site (hidden, unknown, or another site's) — the page
 * then 404s.
 */
export const getAuthor = async (slug: string): Promise<AuthorPage | null> => {
  try {
    const res = await publicFetch<ApiResponse<AuthorPage>>(`/authors/${encodeURIComponent(slug)}`, [
      'authors',
      `author:${slug}`,
    ])
    return res.data
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null
    throw e
  }
}

// ── Guides ───────────────────────────────────────────────────────────────────
// Both endpoints 404 when the site has guides switched off, so null is the
// "this site has no guides" signal and the routes render nothing rather than
// erroring.

export const getArticles = async (): Promise<Article[]> => {
  try {
    const res = await publicFetch<ApiResponse<Article[]>>('/articles', ['articles'])
    return res.data
  } catch {
    return []
  }
}

export const getArticle = async (slug: string): Promise<Article | null> => {
  try {
    const res = await publicFetch<ApiResponse<Article>>(`/articles/${slug}`, [
      'articles',
      `article:${slug}`,
    ])
    return res.data
  } catch {
    return null
  }
}
// News — the same shape as guides, a different section. Both endpoints 404 when
// the site has news switched off, so an empty array / null is the "this site
// publishes no news" signal and the routes render nothing rather than erroring.

/** One request feeds the whole news page: the feed and the rail. */
export interface NewsPageMeta {
  current_page: number
  last_page: number
  /** Posts in the GRID, i.e. every page after the first. */
  per_page: number
  total: number
  /** Page 1 holds this many: the two lead cards plus a full grid. */
  first_page_size: number
}

export interface NewsFeed {
  /**
   * The feed, in order — one page of it.
   *
   * Page 1 carries the two lead cards AND the grid under them, which is why it
   * is two rows longer than the pages after it. The page renders its first two
   * large; nothing here marks them, because which two are "lead" is a layout
   * decision rather than a property of a post.
   */
  posts: Article[]
  popular: Article[]
  /** Null only for the unpaginated `all` shape below. */
  meta: NewsPageMeta | null
}

const EMPTY_FEED: NewsFeed = { posts: [], popular: [], meta: null }

export const getNewsFeed = async (page = 1): Promise<NewsFeed> => {
  try {
    // The page is part of the cache key, so a deeper page does not evict the
    // one the next reader lands on.
    const res = await publicFetch<ApiResponse<NewsFeed>>(`/news${page > 1 ? `?page=${page}` : ''}`, ['news'])
    return res.data ?? EMPTY_FEED
  } catch {
    return EMPTY_FEED
  }
}

/**
 * EVERY post — for the nav gate and the sitemap, which need nothing else.
 *
 * `?all=1` rather than page 1: the sitemap must list every news URL, and a
 * paginated answer would have cut it to one page of entries. That failure is
 * invisible — the sitemap still validates, the missing pages simply never get
 * discovered — so the escape hatch is explicit on both sides.
 */
export const getNews = async (): Promise<Article[]> => {
  try {
    const res = await publicFetch<ApiResponse<NewsFeed>>('/news?all=1', ['news'])
    return res.data?.posts ?? []
  } catch {
    return []
  }
}

/** One page of the Most Popular listing — the rail's own page. */
export interface PopularNewsPage {
  posts: Article[]
  meta: { current_page: number; last_page: number; per_page: number; total: number }
}

/**
 * Every "most popular" pick, paginated.
 *
 * Same selection and order as the rail on /news, so the page is the rail
 * continued rather than a second opinion about what is popular.
 */
export const getPopularNews = async (page = 1): Promise<PopularNewsPage | null> => {
  try {
    const res = await publicFetch<ApiResponse<PopularNewsPage>>(
      `/news/popular${page > 1 ? `?page=${page}` : ''}`,
      ['news', 'news:popular'],
    )
    return res.data ?? null
  } catch {
    return null
  }
}

export const getBestNews = async (): Promise<Article[]> => {
  try {
    // Its own tag: promoting a post should expire the home page without
    // expiring the news listing, and vice versa.
    const res = await publicFetch<ApiResponse<Article[]>>('/news/featured', ['news', 'news:featured'])
    return res.data
  } catch {
    return []
  }
}

export const getNewsPost = async (slug: string): Promise<Article | null> => {
  try {
    const res = await publicFetch<ApiResponse<Article>>(`/news/${slug}`, ['news', `news:${slug}`])
    return res.data
  } catch {
    return null
  }
}

/** A Bonus category with the offers filed under it. */
export interface BonusSection {
  id: number
  name: string
  slug: string
  description: string | null
  /**
   * The type's SVG mark on the API's storage disk, or null.
   *
   * Resolve with `resolveImageUrl()` — the same path shape as a casino
   * category's `logo_path`.
   */
  icon_path: string | null
  position: number
  /**
   * Every bonus filed under this type that is visible on THIS site.
   *
   * NOT `offers.length`: that array is capped by the `limit` the page asked
   * for, so counting it would report "4" for a heading holding sixteen. The
   * server counts the unlimited set with the same visibility rule it uses to
   * build the list.
   */
  offers_count: number
  offers: SpecialOffer[]
}

/**
 * The Bonus area — categories with their offers.
 *
 * ONE call drives both the header dropdown and the home-page sections, so the
 * menu can never advertise a section that is not rendered. Empty categories are
 * already filtered out server-side.
 *
 * Fails CLOSED like the other feature fetches: an empty array means "this site
 * publishes no Bonus area", and both surfaces render nothing.
 */
/** One Bonus category with a page of its offers. */
export interface BonusCategoryPage {
  category: {
    id: number
    name: string
    slug: string
    description: string | null
    /** The same mark the chip that led here carries. */
    icon_path: string | null
    position: number
  }
  offers: SpecialOffer[]
  meta: { current_page: number; last_page: number; per_page: number; total: number }
}

/**
 * A single Bonus category, paginated — what /bonuses/[slug] renders.
 *
 * The menu used to point at `/#bonus-<slug>` anchors on the home page, so a
 * category had no address of its own and showed only the handful of cards the
 * home strip previews. This is that category's page: the SAME selection the
 * strip makes, eight at a time, all of it reachable.
 *
 * Returns null rather than throwing on a 404 so the route can render
 * `notFound()` for an unknown or unpublished slug instead of a 500.
 */
export const getBonusCategory = async (
  slug: string,
  page = 1,
): Promise<BonusCategoryPage | null> => {
  try {
    const res = await publicFetch<ApiResponse<BonusCategoryPage>>(
      `/bonus/${slug}?page=${page}`,
      ['bonus', 'special-offers', `bonus:${slug}`],
    )
    return res.data
  } catch {
    return null
  }
}

export const getBonusArea = async (
  options: { full?: boolean; limit?: number } = {},
): Promise<BonusSection[]> => {
  try {
    /*
     * `full` lifts the per-section cap for the offers LISTING. `limit` sets it
     * explicitly, which is what the home page does — how many bonuses a heading
     * shows there is a layout decision belonging to that page, not a server
     * default it silently inherits.
     *
     * Separate cache tags are unnecessary: the query string is part of the
     * fetch key, so every variant caches apart.
     */
    const query = options.full ? '?limit=0' : options.limit ? `?limit=${options.limit}` : ''
    const res = await publicFetch<ApiResponse<BonusSection[]>>(`/bonus${query}`, ['bonus', 'special-offers'])
    return res.data
  } catch {
    return []
  }
}

// ── Community forum ──────────────────────────────────────────────────────────
//
// A different feature from the review feed at /reviews, which is what
// `ForumSettings` and getReviewFeed above are about. See shared/types/forum.ts.
//
// Every one of these 404s unless the site has `forum_enabled`, enforced by the
// API — so a `notFound()` here is the API's answer, not a guess.

/** The index: sections with their boards, plus the Latest and Hot tabs. */
export const getForumIndex = (): Promise<{ data: ForumIndexResponse }> =>
  publicFetch('/forum', ['forum'])

export const getForumCategory = (
  slug: string,
  page = 1,
): Promise<{ data: ForumCategoryResponse; meta: { current_page: number; last_page: number; per_page: number; total: number } }> =>
  publicFetch(`/forum/${slug}${page > 1 ? `?page=${page}` : ''}`, ['forum', `forum:${slug}`])

/**
 * One discussion with a page of its posts.
 *
 * `after` is the KEYSET cursor — the id of the last post on the previous page.
 * Not an offset: this is the query that grows fastest, and OFFSET 10000 measured
 * 39x slower than the equivalent seek.
 */
export const getForumArticle = (
  categorySlug: string,
  slug: string,
  after?: string | null,
): Promise<{ data: ForumArticleResponse; meta: ForumKeysetMeta }> =>
  publicFetch(
    `/forum/${categorySlug}/${slug}${after ? `?after=${encodeURIComponent(after)}` : ''}`,
    ['forum', `forum:article:${slug}`],
  )
