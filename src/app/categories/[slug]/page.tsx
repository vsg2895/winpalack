import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getCasinoFacets, getCategories, getCategory, getCountries } from '@/lib/api'
import { buildItemListSchema, buildBreadcrumbSchema, buildWebPageSchema, breadcrumbIdFor, jsonLdScript, SHARE_IMAGES } from '@/lib/seo'
import { COPY } from '@/constants/copy'
import CasinoCard from '@/components/CasinoCard'
import CasinoFilters, { LISTING_FACETS } from '@/components/CasinoFilters'
import CategoryNav from '@/components/CategoryNav'
import CountryNav from '@/components/CountryNav'
import { countryNavContinents } from '@/lib/countryNav'
import Pagination from '@/components/Pagination'
import { SITE_URL } from '@/lib/config'
import { canonicalPath } from '@/lib/seo/canonical'
import type { Continent, Country } from '@shared/types/country'
import { casinosHeading } from '@/lib/categories'

const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME ?? ''

type Props = {
  params: Promise<{ slug: string }>
  // Facet values arrive as query params alongside `page`. Unknown keys are
  // ignored by the API, so a stale link cannot break the page.
  searchParams: Promise<Record<string, string | undefined>>
}

/**
 * Canonical PATH for a category view — page number only when past the first.
 *
 * A path, not an absolute URL: `alternates.canonical` and `openGraph.url` are
 * resolved by Next against `metadataBase`, so the host is named in exactly one
 * place (lib/config) and cannot drift per page. JSON-LD needs absolute URLs, so
 * the two call sites below prefix SITE_URL explicitly.
 */
function canonicalPathFor(slug: string, page: number): string {
  return canonicalPath(`/categories/${slug}`, page)
}

/**
 * Countries the filter offers inside this category: only those with casinos in it.
 *
 * Counts scoped to THIS category — see getCountries. Without the scope the
 * dropdown offered "Austria 3" inside Free Spins and then showed two casinos,
 * or none at all, which is the same broken promise the chips used to make.
 */
function filterCountries(continents: Continent[]): Country[] {
  return continents.flatMap((c) => c.countries ?? []).filter((c) => (c.casinos_count ?? 0) > 0)
}

/**
 * The country actually applied. An unknown or empty one falls back to the
 * unfiltered category, so metadata and page must agree on it: the canonical
 * depends on whether a filter is in force.
 */
function appliedCountry(countries: Country[], raw: string | undefined): string | undefined {
  return raw && countries.some((c) => c.slug === raw) ? raw : undefined
}

/**
 * The profile filters this request asked for — currency, game provider.
 *
 * Read off the query string and handed to the API, which bounds them; an
 * unknown value matches nothing and the page shows its empty state with the
 * controls still on it, which is the way back. Shared by generateMetadata and
 * the page so the two can never describe different lists.
 */
function selectedFacets(sp: Record<string, string | undefined>): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {}
  for (const key of LISTING_FACETS) {
    const value = sp[key]?.trim()
    if (value) out[key] = value
  }
  return out
}

/*
 * NO generateStaticParams, deliberately — this route renders on demand,
 * because it reads `searchParams` (?page / filters), which a static render may
 * not touch: an empty params list would build it static and 500 every slug.
 * The root layout no longer reads the session cookie (SEO audit O1), so the
 * searchParams read is now the only thing keeping this route dynamic; the
 * detail routes without one (/casinos/[slug], /news/[slug] …) are ISR.
 *
 * `force-dynamic` is deliberately NOT used: it would also downgrade fetchCache
 * to no-store and send every request to the API, where this leaves the
 * existing per-fetch cache and its tags exactly as they were.
 */

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params
  const sp = await searchParams
  const page = Math.max(1, Number(sp.page) || 1)
  // Country is the only filter this listing offers, so it is the only thing
  // that can make this a filtered view.
  const country = appliedCountry(filterCountries((await getCountries(slug))?.data ?? []), sp.country)
  // The same filters the body applies, so `isEmpty` below describes the page
  // actually served rather than the unfiltered category.
  const facetFilters = selectedFacets(sp)
  try {
    const { data } = await getCategory(slug, page, country, undefined, facetFilters)
    // Distinct title per page so paginated views are never reported as duplicates.
    const heading = casinosHeading(data.category.name)
    const title = page > 1 ? `${heading} — Page ${page}` : heading
    // Was `Best <name> casinos reviewed by <brand>.` — only ~50 characters and
    // formulaic. Composing the category name with this site's own line gives a
    // description long enough for a real snippet, and distinct per domain.
    const description = `${heading} — ${COPY.categories.categoryMetaSuffix}`
    const canonical = canonicalPathFor(slug, country ? 1 : page)

    /*
     * An EMPTY category is `noindex, follow`, and the sitemap leaves it out
     * (`casinos_count > 0` in sitemap.ts). A page saying "no casinos" that still
     * asked to be indexed is what Google files as a soft 404. Driven by the
     * data: attaching a casino makes it indexable on the next regeneration.
     * Past-the-end pages never get here: they 404.
     */
    const isEmpty = data.casinos.length === 0
    // The editor's "keep out of search results" switch; the sitemap endpoint
    // drops the category on the same flag.
    const isHidden = data.category.noindex === true

    return {
      title,
      // A country-filtered view gets NO `noindex`. Its canonical names the
      // unfiltered category's FIRST page on every page of the filter — page N
      // of "Germany" holds different casinos from page N of the category, so
      // pointing it there would name a page that is not its copy. That is the
      // signal Google consolidates on; a noindex stacked on top of it
      // suppresses the page instead of folding it in, and over time a
      // noindexed page stops passing on the links it carries.
      description,
      // Self-referencing canonical: this route is now the canonical home of a
      // category, and /casinos?category=<slug> 301s here (see next.config).
      alternates: { canonical },
      ...(isEmpty || isHidden ? { robots: { index: false, follow: true } } : {}),
      openGraph: { type: 'website', url: canonical, siteName: SITE_NAME, title, description, images: SHARE_IMAGES },
    }
  } catch {
    return { title: COPY.errors.notFound }
  }
}

export default async function CategoryDetailPage({ params, searchParams }: Props) {
  const { slug } = await params
  const sp = await searchParams
  const page = Math.max(1, Number(sp.page) || 1)

  /*
   * COUNTRY IS THE ONLY FILTER HERE, and it filters WITHIN the category.
   *
   * This page used to carry four facet dropdowns (country, licence, payment
   * method, game provider) driven by /casinos/facets, and filtering through
   * them abandoned pagination: the whole matching set came back at once and the
   * paginator was hidden, so page numbers silently stopped meaning anything.
   *
   * The category endpoint already takes a `country`, which is what the home
   * page and /casinos filter with — so the filter is now the same control, over
   * the same parameter, and the result is still a real page of a category:
   * /categories/most-popular?country=monaco is Most Popular in Monaco, page by
   * page, ranks continuing across pages.
   *
   * An unknown or empty country falls back to the unfiltered category rather
   * than an empty list, so a stale link degrades instead of breaking.
   */
  const continents = (await getCountries(slug))?.data ?? []
  const countries = filterCountries(continents)
  const country = appliedCountry(countries, sp.country)
  const facetFilters = selectedFacets(sp)

  /*
   * THE CATEGORY LIST, so this page can move to another category.
   *
   * It was missing, and that was the whole complaint: choosing a category on
   * the home page or /casinos landed here, where the only control left was the
   * country — so changing your mind meant going BACK to the page you came from.
   * The chips are the same component and the same links /casinos renders, with
   * this category marked current, so the two listings now offer the same
   * navigation and a reader can move sideways from either one.
   *
   * Scoped to the country in force, exactly as on /casinos: the chips are
   * nested inside the country filter, so a category holding nothing in the
   * chosen country is not offered.
   */
  const categories = (await getCategories(country)).data
  // Values counted over THIS category's casinos — see getCasinoFacets.
  const facets = await getCasinoFacets(slug)

  let payload
  try {
    payload = (await getCategory(slug, page, country, undefined, facetFilters)).data
  } catch {
    notFound()
  }

  const { category, meta } = payload
  const casinos = payload.casinos

  /*
   * A PAGE NUMBER PAST THE END IS NOT A PAGE.
   *
   * Without this, /categories/<slug>?page=999 rendered an empty list with HTTP 200 and a
   * self-referencing canonical — so every out-of-range number any crawler ever
   * guessed became its own indexable URL claiming to be a real page of the
   * category. Google calls that a soft 404 and reports it as an error; worse,
   * it spends crawl budget enumerating pages that do not exist.
   *
   * `page > 1` is part of the test on purpose: an EMPTY listing still has a
   * legitimate page 1 (`last_page` is 1, or 0 when the list is empty), and that
   * page must render its empty state rather than 404 — the filters on it are
   * the only way back.
   *
   * Same rule, same shape, as /news and /news/most-popular.
   */
  if (page > 1 && page > (meta?.last_page ?? 1)) notFound()
  // Position continues across pages so the ItemList reflects the real ranking
  // rather than restarting at 1 on every page.
  const offset = ((meta?.current_page ?? page) - 1) * (meta?.per_page ?? casinos.length)
  // The same URL the canonical names, so the graph never describes a page the
  // <head> disowns.
  const pageUrl = `${SITE_URL}${canonicalPathFor(slug, country ? 1 : page)}`
  const heading = casinosHeading(category.name)
  const listSchema = buildItemListSchema(
    heading,
    pageUrl,
    casinos.map((c, i) => ({ position: offset + i + 1, name: c.name, url: `${SITE_URL}/casinos/${c.slug}` })),
  )
  const breadcrumb = buildBreadcrumbSchema(
    [
      { name: 'Home', url: SITE_URL },
      { name: 'Categories', url: `${SITE_URL}/categories` },
      { name: category.name, url: `${SITE_URL}/categories/${slug}` },
    ],
    pageUrl,
  )
  const graph = [
    buildWebPageSchema({
      name: heading,
      url: pageUrl,
      // The same sentence generateMetadata puts in the meta description. The
      // formulaic "Best <name> casinos reviewed by <brand>." that was here
      // survived from the template: it contradicted the description actually
      // served in the <head>, and read identically on every sibling domain.
      description: `${heading} — ${COPY.categories.categoryMetaSuffix}`,
      breadcrumbId: breadcrumbIdFor(pageUrl),
    }),
    breadcrumb,
    listSchema,
  ]

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(graph) }} />

      <main className="py-6 px-4 sm:px-6 sm:py-12 lg:px-8">
        {/* Same 90rem measure and the same card blocks as /casinos. */}
        <div className="mx-auto max-w-[90rem]">
          <nav className="mb-3 text-sm sm:mb-6 text-zinc-400">
            <Link href="/" className="inline-block -mx-1 px-1 py-3 -my-3 hover:text-emerald-600">Home</Link> / <Link href="/categories" className="inline-block -mx-1 px-1 py-3 -my-3 hover:text-emerald-600">Categories</Link> / <span className="text-zinc-600">{category.name}</span>
          </nav>
          <h1 className="text-2xl font-bold sm:text-3xl text-zinc-900">{heading}</h1>

          {/* The SAME control as the home page and /casinos — one pill-shaped
              dropdown with flags, grouped by continent and searchable — rather
              than this page's own native <select>. `basePath` is this category,
              so choosing a country narrows the category instead of leaving it.

              Rendered only when some country actually has casinos: a filter
              whose every option returns the same list is noise. */}
          {countries.length > 0 && (
            <div className="mt-4 mb-4 sm:mt-6">
              <CountryNav continents={countryNavContinents(continents)} selected={country} basePath={`/categories/${slug}`} />
            </div>
          )}

          {/* The category chips, with THIS category current — the control this
              page was missing. Same component, same links as /casinos. */}
          {categories.length > 0 && (
            <div className="mb-4"><CategoryNav categories={categories} selected={slug} country={country} /></div>
          )}

          {/* Currency and game provider, narrowing this category. Renders
              nothing until the operator profiles carry the data. */}
          <CasinoFilters
            className="mb-5 sm:mb-8"
            facets={facets}
            selected={facetFilters}
            basePath={`/categories/${slug}`}
            carry={{ country }}
            triggerClassName="flex min-h-11 w-full items-center justify-between gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:border-emerald-300"
            panelClassName="absolute left-0 z-30 mt-2 max-h-80 w-full min-w-[14rem] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg"
            itemClassName="text-slate-600 hover:bg-emerald-50 hover:text-emerald-700"
            activeItemClassName="bg-emerald-50 font-semibold text-emerald-700"
          />

          {casinos.length === 0 ? (
            <p className="mt-6 text-zinc-500">{COPY.casinos.noResults}</p>
          ) : (
            /* The same blocks as the home page and /casinos: two compact cards
               per row from `md` up, one below it. A category page is the same
               kind of list, so it should not be a different kind of card. */
            <>
            <ol className="mt-5 sm:mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-5">
              {casinos.map((casino, i) => <CasinoCard key={casino.id} casino={casino} rank={offset + i + 1} compact />)}
            </ol>
            </>
          )}
          {/* Paginates under the filter too, because the filter is now part of
              the same paginated request. The country rides along in basePath so
              page 2 continues the list page 1 showed rather than dropping back
              to every country. */}
          <Pagination
            basePath={(() => {
              const params = new URLSearchParams()
              if (country) params.set('country', country)
              // Page 2 of a FILTERED category must stay filtered, or the second
              // page silently returns the reader to the whole category.
              for (const [key, value] of Object.entries(facetFilters)) if (value) params.set(key, value)
              const query = params.toString()
              return query === '' ? `/categories/${slug}` : `/categories/${slug}?${query}`
            })()}
            current={meta?.current_page ?? 1}
            last={meta?.last_page ?? 1}
          />
        </div>
      </main>
    </>
  )
}
