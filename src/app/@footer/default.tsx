import { SiteChromeFooter } from '@/components/SiteChrome'
import { getSiteCopy } from '@/lib/api'

/**
 * The footer on every route that is NOT one offer's page.
 *
 * `default.tsx` is what a parallel slot renders when nothing inside it matches
 * the URL — which here is almost every page on the site. None of them is about
 * a single operator, so the wording is the site's own.
 */
export default async function SiteChromeFooterSlot() {
  return <SiteChromeFooter copy={await getSiteCopy()} />
}
