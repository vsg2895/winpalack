/**
 * The browser-side signal that the forum session changed.
 *
 * ── Why this exists ─────────────────────────────────────────────────────────
 *
 * Who is signed in lives in an httpOnly cookie, so every SERVER-rendered view
 * re-reads it on `router.refresh()` and is always correct. The header's account
 * control is the one exception: it is a client island in the ROOT LAYOUT (it
 * has to be — reading the cookie there made every page on the site dynamic, SEO
 * audit O1), and a client island is not remounted by a soft navigation or by
 * `router.refresh()`. It asked `/api/forum/me` once on mount and kept that
 * answer, so a member who had just signed in still saw "Sign in" in the header
 * until they reloaded the page by hand.
 *
 * `router.refresh()` cannot fix that: it re-runs the server render, and this
 * control's state does not come from the server render. So the auth flows say
 * out loud that the session changed, and the control listens.
 *
 * A plain DOM event rather than a context or a store: the publisher
 * (/login, the Google button, the account page's sign-out) and the subscriber
 * (the header) are in different subtrees with no common provider between them,
 * and adding one would wrap every page on the site in a client boundary — the
 * exact cost this control was built to avoid.
 *
 * It is a NOTIFICATION, never the state itself. Nobody may read who is signed
 * in from it: the cookie is httpOnly and the answer comes from the server, so
 * a listener re-ASKS rather than being told. That keeps this module unable to
 * carry an identity a page could be fooled into trusting.
 */
export const FORUM_SESSION_EVENT = 'winpalack:forum-session'

/**
 * Say that the session changed — call AFTER the request that changed it has
 * resolved, so the cookie is already written when a listener re-asks.
 */
export function notifyForumSessionChanged(): void {
  if (typeof window === 'undefined') return

  window.dispatchEvent(new Event(FORUM_SESSION_EVENT))
}

/** Subscribe; returns the unsubscribe, for an effect's cleanup. */
export function onForumSessionChange(handler: () => void): () => void {
  if (typeof window === 'undefined') return () => {}

  window.addEventListener(FORUM_SESSION_EVENT, handler)

  return () => window.removeEventListener(FORUM_SESSION_EVENT, handler)
}
