import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getCasinoFacets, getCategories, getCategory, getCountries } from '@/lib/api'
import { buildItemListSchema, buildWebPageSchema, jsonLdScript, SHARE_IMAGES } from '@/lib/seo'
import { canonicalPath } from '@/lib/seo/canonical'
import { COPY } from '@/constants/copy'
import CasinoCard from '@/components/CasinoCard'
import CasinoFilters, { LISTING_FACETS } from '@/components/CasinoFilters'
import CategoryNav from '@/components/CategoryNav'
import CountryNav from '@/components/CountryNav'
import { countryNavContinents } from '@/lib/countryNav'
import Pagination from '@/components/Pagination'
import type { Category } from '@shared/types/category'
import { SITE_URL } from '@/lib/config'

const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME ?? ''

/**
 * Casinos per page on this listing.
 *
 * Passed explicitly rather than left to the server's own size, exactly as the
 * home page does: this surface shows the same two-up card blocks, and ten fills
 * five rows of them. The server clamps anything above 24, and the OTHER five
 * sites are untouched — `per_page` is a request parameter, not a shared
 * constant, so nothing here changes what /categories/<slug> or the sibling
 * domains paginate by.
 */
const CASINOS_PER_PAGE = 22


type Props = {
  // `currency` and `provider` ride alongside the existing three. An index
  // signature rather than named keys, so LISTING_FACETS stays the one place a
  // facet is named and adding `licence` later needs no change here.
  searchParams: Promise<{ category?: string; page?: string; country?: string } & Record<string, string | undefined>>
}

async function resolve(searchParams: Props['searchParams']) {
  const sp = await searchParams
  const page = Math.max(1, Number(sp.page) || 1)

  // Same country-then-category resolution as the home page: the country is the
  // outer filter, so the category list is fetched scoped to it and a category
  // that holds nothing in the chosen country never appears. A country that is
  // not on offer falls back to "all countries" rather than an empty listing.
  const continents = (await getCountries())?.data ?? []
  const countries = continents.flatMap((c) => c.countries ?? []).filter((c) => (c.casinos_count ?? 0) > 0)
  const country =
    sp.country && countries.some((c) => c.slug === sp.country) ? sp.country : undefined

  const categories = (await getCategories(country)).data
  // `requested` is the category the URL actually asked for; `selected` falls back
  // to the first category so the page always renders something. The two must stay
  // distinct: the canonical may only reflect what was requested, or the clean
  // /casinos URL would declare itself a duplicate of /casinos?category=<first>.
  const requested =
    sp.category && categories.some((c) => c.slug === sp.category) ? sp.category : undefined
  const selected = requested ?? categories[0]?.slug

  /*
   * The profile filters in force — currency and game provider.
   *
   * Read straight off the query string and handed to the API, which bounds and
   * validates them; an unknown value simply matches nothing, and the page then
   * shows its empty state with the controls still on it, which is the way back.
   * They are NOT part of the canonical (see canonicalPathFor) — a filtered view
   * is a slice of this listing, not a page of its own.
   */
  const facetFilters: Record<string, string | undefined> = {}
  for (const key of LISTING_FACETS) {
    const value = sp[key]?.trim()
    if (value) facetFilters[key] = value
  }

  // Scoped to the category being shown, so a currency with no casinos in it is
  // never offered here — see getCasinoFacets.
  const facets = await getCasinoFacets(selected)

  return { categories, requested, selected, page, continents, countries, country, facetFilters, facets }
}

/**
 * The canonical URL for this listing view.
 *
 * TAKES `requested`, NOT `selected`. That distinction is the whole bug this
 * function used to have, and `resolve()` above explains both halves of it:
 * `selected` falls back to the first category so the page always renders
 * something, while `requested` is what the URL actually asked for. Handed
 * `selected`, the bare /casinos?page=2 declared itself a copy of
 * /categories/<first-category>?page=2 — which is exactly what Search Console
 * reported, and it meant the catalogue's own paginated pages were never indexed
 * under their own URL.
 *
 * /casinos is the canonical UNFILTERED catalogue and self-canonicals, including
 * past page 1. /categories/<slug> is the canonical home of each FILTERED view,
 * and /casinos?category=<slug> 301s there (next.config.ts, plus the same rule in
 * lib/seo/redirects.ts so it folds into one hop) — so a category can never reach
 * this page and the two routes cannot canonical at each other.
 *
 * `canonicalPath` returns a PATH, not an absolute URL: Next resolves
 * alternates.canonical and openGraph.url against `metadataBase`, so the host is
 * named once (lib/config) and cannot drift per page. JSON-LD needs absolute
 * URLs and uses `canonicalUrl` at its own call site.
 */
function canonicalPathFor(requested: string | undefined, page: number): string {
  return requested ? canonicalPath(`/categories/${requested}`, page) : canonicalPath('/casinos', page)
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { requested, page } = await resolve(searchParams)
  // Page 2+ gets its own title so paginated views are not reported as duplicate
  // titles, and so a searcher landing on one knows where they are.
  const title = page > 1 ? `${COPY.casinos.pageTitle} — Page ${page}` : COPY.casinos.pageTitle
  const canonical = canonicalPathFor(requested, page)

  return {
    title,
    description: COPY.casinos.pageDescription,
    // Self-referencing canonical. Pointing page 3 back at page 1 tells Google
    // the deeper pages are duplicates of the first, so the casinos listed only
    // on those pages never get indexed.
    //
    // A country-filtered view (`?country=`) gets NO `noindex`. The canonical
    // above already names the unfiltered listing as the one true copy, which is
    // the signal Google acts on; adding noindex on top of it suppresses the
    // page without consolidating anything, and a noindexed page passes on
    // nothing it links to in the long run.
    alternates: { canonical },
    openGraph: { type: 'website', url: canonical, siteName: SITE_NAME, title, description: COPY.casinos.pageDescription, images: SHARE_IMAGES },
  }
}

export default async function CasinosPage({ searchParams }: Props) {
  const { categories, requested, selected, page, continents, countries, country, facetFilters, facets } =
    await resolve(searchParams)

  if (!selected) {
    return (
      <main className="px-4 py-6 sm:px-6 sm:py-16 lg:px-8">
        <div className="mx-auto max-w-[90rem]">
          <h1 className="font-display text-2xl sm:text-4xl font-semibold text-slate-900">{COPY.casinos.pageTitle}</h1>
          {/* The filter stays reachable on the empty state, or a country that
              leaves no categories would be a dead end with no way back. */}
          {countries.length > 0 && (
            <div className="mt-8">
              <CountryNav continents={countryNavContinents(continents)} selected={country} basePath="/casinos" />
            </div>
          )}
          <p className="mt-4 text-slate-500">{COPY.casinos.noResults}</p>
        </div>
      </main>
    )
  }

  const { category, casinos, meta } = (
    await getCategory(selected, page, country, CASINOS_PER_PAGE, facetFilters)
  ).data

  /*
   * A PAGE NUMBER PAST THE END IS NOT A PAGE.
   *
   * Without this, /casinos?page=999 rendered an empty list with HTTP 200 and a
   * self-referencing canonical — so every out-of-range number any crawler ever
   * guessed became its own indexable URL claiming to be a real page of the
   * catalogue. Google calls that a soft 404 and reports it as an error; worse,
   * it spends crawl budget enumerating pages that do not exist.
   *
   * `page > 1` is part of the test on purpose: an EMPTY listing still has a
   * legitimate page 1 (`last_page` is 1, or 0 when the list is empty), and that
   * page must render its empty state rather than 404 — the filters on it are
   * the only way back.
   *
   * Same rule, same shape, as /news and /news/most-popular.
   */
  if (page > 1 && page > meta.last_page) notFound()
  /*
   * Paginate on THIS route.
   *
   * These links used to point at `/categories/<slug>?page=N`, so clicking "2"
   * on /casinos silently moved the visitor to a different URL — they asked for
   * the next page of the list they were reading and got a different page
   * instead. A listing paginates itself; that is the whole contract of a
   * paginator.
   *
   * `category` is deliberately NOT in the query string: next.config 301s
   * /casinos?category=<slug> to /categories/<slug>, so putting it back would
   * reintroduce the same jump through a redirect. Bare /casinos renders the
   * default category, and `page` and `country` are both carried, so page 2
   * shows the continuation of exactly the list page 1 showed.
   *
   * The canonical now reflects what the URL ASKED for rather than what the page
   * fell back to rendering, so bare /casinos (and every page of it) is its own
   * canonical and no longer declares itself a copy of the first category.
   */
  const basePath = (() => {
    const params = new URLSearchParams()
    if (country) params.set('country', country)
    // Page 2 of a FILTERED list must be page 2 of that list. Without this the
    // paginator dropped the filters and silently returned the reader to the
    // unfiltered catalogue on the second page.
    for (const [key, value] of Object.entries(facetFilters)) if (value) params.set(key, value)
    const query = params.toString()
    return query === '' ? '/casinos' : `/casinos?${query}`
  })()
  const cats = categories as Category[]

  const listSchema = buildItemListSchema(
    `${category.name} — ${COPY.casinos.pageTitle}`,
    `${SITE_URL}/categories/${selected}`,
    casinos.map((c, i) => ({ position: (meta.current_page - 1) * meta.per_page + i + 1, name: c.name, url: `${SITE_URL}/casinos/${c.slug}` })),
  )

  const graph = [
    buildWebPageSchema({
      name: COPY.casinos.pageTitle,
      url: `${SITE_URL}${canonicalPathFor(requested, page)}`,
      description: COPY.casinos.pageDescription,
    }),
    listSchema,
  ]

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(graph) }} />
      <main className="px-4 py-6 sm:px-6 sm:py-16 lg:px-8">
        <div className="mx-auto max-w-[90rem]">
          <header className="mb-4 sm:mb-8">
            <h1 className="font-display text-2xl sm:text-4xl font-semibold text-slate-900">{COPY.casinos.pageTitle}</h1>
            <p className="mt-1 text-sm text-slate-500 sm:mt-2 sm:text-base">{COPY.casinos.pageDescription}</p>
          </header>

          {/* Country first, categories nested inside it — the same pair as the
              home page. The country filter renders independently of the
              categories so it stays reachable even when the chosen country
              leaves no categories to show. */}
          {countries.length > 0 && (
            <div className="mb-4">
              <CountryNav continents={countryNavContinents(continents)} selected={country} basePath="/casinos" />
            </div>
          )}
          <div className="mb-4"><CategoryNav categories={cats} selected={selected} country={country} /></div>

          {/* Currency and game provider, from the operator profiles. UNDER the
              category chips because they are the inner filter: the category
              decides which catalogue is being read, these narrow it. Renders
              nothing until some casino here carries the data — see the API's
              facet rule — so it costs an untouched site nothing.

              winpalack predates the theme tokens the component defaults to, so
              it passes its own palette classes, exactly as it does to its nav
              dropdowns. */}
          <CasinoFilters
            className="mb-5 sm:mb-8"
            facets={facets}
            selected={facetFilters}
            basePath="/casinos"
            carry={{ country }}
            triggerClassName="flex min-h-11 w-full items-center justify-between gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:border-emerald-300"
            panelClassName="absolute left-0 z-30 mt-2 max-h-80 w-full min-w-[14rem] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg"
            itemClassName="text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
            activeItemClassName="bg-emerald-50 font-semibold text-emerald-700"
          />

          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-slate-900">{category.name}</h2>
            <span className="text-sm text-slate-400">{meta.total} casinos</span>
          </div>

          {casinos.length === 0 ? (
            <p className="text-slate-500">{COPY.casinos.noResults}</p>
          ) : (
            /* The home page's blocks: two compact cards per row from `md` up,
               one below it. `compact` is what makes a half-width card stay the
               height of a full-width one — see CasinoCard. */
            <>
            <ol className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-5">
              {casinos.map((casino, i) => (
                <CasinoCard key={casino.id} casino={casino} rank={(meta.current_page - 1) * meta.per_page + i + 1} compact />
              ))}
            </ol>
            </>
          )}

          <Pagination basePath={basePath} current={meta.current_page} last={meta.last_page} />
        </div>
      </main>
    </>
  )
}
