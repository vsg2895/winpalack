import { SiteChromeFooter } from '@/components/SiteChrome'
import { getSiteCopy } from '@/lib/api'

/**
 * The footer on ONE offer's page, where a casino is known.
 *
 * A parallel slot receives the params of its own segment, which is what lets
 * this ask for that casino's chrome — the admin's wording for the operator,
 * layered over the site's. An unknown slug, or a casino nobody has tuned,
 * answers with the site's wording, so this never renders less than before.
 */
export default async function SiteChromeFooterOfferSlot({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params

  return <SiteChromeFooter copy={await getSiteCopy(slug)} />
}
