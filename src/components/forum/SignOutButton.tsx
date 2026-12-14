'use client'

import { useRouter } from 'next/navigation'
import { notifyForumSessionChanged } from '@/lib/forumSessionClient'

/**
 * Sign out, from the member's own account page.
 *
 * `credentials: 'same-origin'` is explicit here for the same reason it is on
 * every other call in this flow: the session cookie is what the handler needs
 * to revoke the token upstream, and a sign-out that quietly failed to send it
 * would clear the cookie while leaving a live token on the server.
 */
export default function SignOutButton() {
  const router = useRouter()

  async function signOut() {
    await fetch('/api/forum/auth/logout', { method: 'POST', credentials: 'same-origin' })

    // The header's account control is a client island in the root layout, so
    // the refresh below never reaches it — without this it would keep showing
    // the member's name on the sign-in page they are about to be sent to.
    notifyForumSessionChanged()

    // refresh(), because who is signed in is decided on the server from the
    // cookie — a client state change alone would leave the page stale.
    router.refresh()
  }

  return (
    <button
      type="button"
      onClick={signOut}
      className="text-sm font-semibold text-slate-500 transition-colors hover:text-emerald-700"
    >
      Sign out
    </button>
  )
}
