'use client'

import { createContext, useContext } from 'react'

import type { SiteChromeCopy } from '@shared/types/specialOffer'

/**
 * The admin's wording for the header, newsletter bar and footer, handed to the
 * CLIENT components that render parts of them.
 *
 * A context rather than props, because the pieces that need it are scattered:
 * NewsletterForm is rendered with a different set of layout props on every
 * site and sometimes twice on one page, and CookieSettingsButton sits deep in
 * a footer column. Threading a `copy` prop through each of those call sites
 * would mean editing them all again the next time a string joins the list.
 *
 * The default is `{}`, which is also what the API returns for an untouched
 * site, so a component rendered outside the provider — a preview, a test, a
 * page that forgot to wrap — falls back to its own `copy.ts` rather than
 * crashing or rendering blank.
 */
const SiteCopyContext = createContext<SiteChromeCopy>({})

export function SiteCopyProvider({
  copy,
  children,
}: {
  copy: SiteChromeCopy
  children: React.ReactNode
}) {
  return <SiteCopyContext.Provider value={copy}>{children}</SiteCopyContext.Provider>
}

/**
 * The overrides in force, as a sparse map.
 *
 * ONLY OVERRIDDEN KEYS ARE PRESENT, so every read goes through `??` to this
 * site's own string:
 *
 *   siteCopy.newsletter_button ?? COPY.newsletter.button
 *
 * That absence is the contract, not an oversight — see the note on
 * `SiteChromeCopy`. The sites are separate domains serving one catalogue, and
 * resolving every key to a shared default would give them all one voice.
 */
export function useSiteCopy(): SiteChromeCopy {
  return useContext(SiteCopyContext)
}
