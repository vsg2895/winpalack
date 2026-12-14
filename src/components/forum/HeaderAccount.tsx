'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import AccountMenu from './AccountMenu'
import { onForumSessionChange } from '@/lib/forumSessionClient'

/** What /api/forum/me returns for a signed-in member. */
interface HeaderMember {
  display_name: string
  verified: boolean
  role: string
}

/**
 * The floor between visibility re-checks in the header control below.
 *
 * Without it, every alt-tab would cost a round trip for a control that changes
 * a handful of times in a whole session. A minute is short enough that a member
 * who signed out in another tab finds this one correct when they come back, and
 * long enough that ordinary tab-switching costs nothing.
 */
const RECHECK_AFTER_MS = 60_000

/**
 * The account control in the header.
 *
 * A CLIENT island that asks /api/forum/me who is signed in. It used to be a
 * Server Component reading the session cookie, and a cookie read in the root
 * layout made every page on the site dynamic — no ISR, no edge cache (SEO audit
 * O1). Asking from the browser keeps the pages static.
 *
 * Until the answer arrives it renders an empty slot the size of the control,
 * not the guest menu, so a signed-in member never sees "Sign in" flash and the
 * header does not shift. Any failure resolves to the guest menu, as the server
 * version did. Nothing here is indexed content.
 *
 * Renders nothing when the community forum is off for this site: accounts exist
 * for the forum, and a control leading nowhere is worse than no control.
 *
 * ── It re-asks, and it has to ───────────────────────────────────────────────
 *
 * This island lives in the ROOT LAYOUT, so a soft navigation does not remount
 * it and `router.refresh()` does not touch it — refresh re-runs the SERVER
 * render, and this control's state does not come from there. Asking once on
 * mount therefore meant a member who had just signed in kept seeing "Sign in"
 * until they reloaded the page by hand. Two things make it ask again:
 *
 *  - every auth flow fires `notifyForumSessionChanged()` once its request has
 *    resolved (so the cookie is already written), and
 *  - the tab becoming visible again, at most once a minute, which catches a
 *    sign-out in another tab and a session that expired while the tab sat in
 *    the background.
 *
 * A re-ask never resets to `undefined`. The previous answer stays on screen
 * until the new one lands, so a navigation cannot make the header blink or
 * shift.
 */
export default function HeaderAccount({ enabled }: { enabled: boolean }) {
  // undefined = still asking; null = guest.
  const [member, setMember] = useState<HeaderMember | null | undefined>(undefined)

  /*
   * The newest ask wins.
   *
   * A sign-in fires a re-ask while the first one may still be in flight, and
   * the two can resolve in either order — on a slow connection the ORIGINAL
   * "you are a guest" would land last and put the header straight back to
   * "Sign in". A ticket per ask, and only the current ticket may write.
   */
  const latestAsk = useRef(0)
  const askedAt = useRef(0)

  const ask = useCallback(async () => {
    if (!enabled) return

    const ticket = ++latestAsk.current
    askedAt.current = Date.now()

    try {
      const res = await fetch('/api/forum/me', { credentials: 'same-origin', cache: 'no-store' })
      const json = res.ok
        ? ((await res.json()) as { data: HeaderMember | null })
        : { data: null }

      if (ticket === latestAsk.current) setMember(json.data ?? null)
    } catch {
      // Any failure resolves to the guest menu, as the server version did.
      if (ticket === latestAsk.current) setMember(null)
    }
  }, [enabled])

  useEffect(() => {
    if (!enabled) return

    void ask()

    // Signing in, signing out and the Google button all announce themselves —
    // see lib/forumSessionClient.
    return onForumSessionChange(() => {
      void ask()
    })
  }, [enabled, ask])

  useEffect(() => {
    if (!enabled) return

    function onVisibility() {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - askedAt.current < RECHECK_AFTER_MS) return

      void ask()
    }

    document.addEventListener('visibilitychange', onVisibility)

    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [enabled, ask])

  if (!enabled) return null

  if (member === undefined) {
    // Same footprint as the guest trigger: 74px (padding + 32px disc + gap +
    // chevron), 44px below 375px where the chevron is hidden.
    return <div aria-hidden className="min-h-11 w-[4.625rem] max-[374px]:w-11" />
  }

  if (member === null) {
    return (
      <AccountMenu
        label="Account"
        entries={[
          { href: '/login', label: 'Sign in', primary: true },
          { href: '/register', label: 'Create an account' },
        ]}
      />
    )
  }

  return (
    <AccountMenu
      label={member.display_name}
      initial={member.display_name.slice(0, 1).toUpperCase()}
      // An unconfirmed account cannot post, so the menu says so rather than
      // letting them find out at the reply form.
      badge={
        !member.verified
          ? 'Confirm your email to post'
          : member.role !== 'user'
            ? member.role
            : null
      }
      entries={[
        { href: '/forum/account', label: 'My account', primary: true },
        { href: '/forum', label: 'Community forum' },
      ]}
      signOut
    />
  )
}
