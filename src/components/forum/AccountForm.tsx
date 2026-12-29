'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import GoogleSignInButton from '@/components/forum/GoogleSignInButton'
import { notifyForumSessionChanged } from '@/lib/forumSessionClient'
import { collectDeviceReport } from '@/lib/deviceReport'
import { COUNTRIES } from '@shared/types/countries'

/**
 * Sign in / create account.
 *
 * One component with two modes rather than two pages: the fields overlap almost
 * entirely and a visitor who guessed wrong should switch without losing what
 * they typed.
 *
 * The token never reaches this component. `/api/forum/auth/login` puts it
 * straight into an httpOnly cookie and returns only the member — so there is
 * nothing here for a stored-XSS bug to steal.
 */
type Mode = 'signin' | 'register'

export default function AccountForm({ next, initialMode = 'signin' }: { next?: string; initialMode?: Mode }) {
  const router = useRouter()
  // The header's "Create an account" entry links to ?mode=register, so the form
  // opens on the tab the visitor actually asked for.
  const [mode, setMode] = useState<Mode>(initialMode)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({})

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)
    setNotice(null)
    setFieldErrors({})
    setBusy(true)

    const form = new FormData(e.currentTarget)

    try {
      if (mode === 'signin') {
        const res = await fetch('/api/forum/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: form.get('email'), password: form.get('password') }),
        })

        const json = (await res.json().catch(() => ({}))) as { message?: string }

        if (!res.ok) {
          setError(json.message ?? 'Could not sign in.')
          return
        }

        /*
         * TWO different things have to be told, and `router.refresh()` only
         * does one of them.
         *
         * The refresh re-runs the SERVER render, which is what decides between
         * the reply form and the sign-in prompt on an article page — that part
         * has always worked. The header's account control is a client island in
         * the root layout, so a soft navigation never remounts it and a refresh
         * never reaches it: it kept showing "Sign in" until the member reloaded
         * the page by hand. The notification below is what tells it to re-ask.
         *
         * Fired AFTER the fetch resolved, so the session cookie this response
         * set is already in the jar when the header asks who is signed in.
         */
        notifyForumSessionChanged()

        // A full refresh, not a client-side state flip: the article page decides
        // between the reply form and the sign-in prompt on the SERVER, from the
        // cookie. Only a refresh re-runs that decision.
        router.replace(next || '/forum')
        router.refresh()
        return
      }

      const res = await fetch('/api/forum/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          display_name: form.get('display_name'),
          email: form.get('email'),
          password: form.get('password'),
          // An unchecked box submits nothing, so `form.get` returns null —
          // hence the explicit boolean rather than passing the raw value
          // through. The server treats a missing key the same way, but being
          // explicit here means the payload always says what was meant.
          marketing_consent: form.get('marketing_consent') === '1',
          website: form.get('website') ?? '',
          // What this browser is, recorded beside the country the API already
          // resolves. Never blocks the submit: the collector returns undefined
          // on anything it cannot read, and `undefined` drops out of JSON.
          device: collectDeviceReport(),
          /*
           * The country the member CHOSE. Optional at every step: an untouched
           * select posts '', the proxy drops an empty value and the server's
           * Form Request treats a missing key as "not stated" rather than
           * refusing the registration.
           *
           * Sent as `country_code`, the SAME name the subscribe form uses, so
           * one validation rule and one normaliser serve both. The column it
           * lands in is `declared_country_code`, because the row carries a
           * second, OBSERVED country beside it — resolved from the address by
           * the API and never submitted from here.
           */
          country_code: form.get('country_code') ?? '',
        }),
      })

      const json = (await res.json().catch(() => ({}))) as {
        data?: { message?: string }
        message?: string
        errors?: Record<string, string[]>
      }

      if (!res.ok) {
        setFieldErrors(json.errors ?? {})
        setError(json.message ?? 'Could not create that account.')
        return
      }

      setNotice(json.data?.message ?? 'Check your email to confirm your address.')
    } catch {
      setError('Something went wrong. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  const field = 'w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30'

  function errorFor(name: string) {
    return fieldErrors[name]?.[0]
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6">
      {/* Radio-style mode switch, keyboard operable as ordinary buttons. */}
      <div className="mb-5 flex gap-1 rounded-full bg-slate-100 p-1" role="group" aria-label="Account">
        {(['signin', 'register'] as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            onClick={() => {
              setMode(m); setError(null); setNotice(null); setFieldErrors({})
              // Keep the address honest: /login shows the sign-in form,
              // /register the sign-up form. `replace`, not `push`, so the
              // toggle does not fill the back button with form flips.
              router.replace(`${m === 'signin' ? '/login' : '/register'}${next ? `?next=${encodeURIComponent(next)}` : ''}`)
            }}
            className={`flex-1 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              mode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {m === 'signin' ? 'Sign in' : 'Create account'}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="flex flex-col gap-3">
        {mode === 'register' && (
          <div>
            <label htmlFor="display_name" className="mb-1 block text-xs font-semibold text-slate-700">
              Display name
            </label>
            <input id="display_name" name="display_name" required minLength={2} maxLength={60} autoComplete="nickname" placeholder="Shown on your posts" className={field} />
            {errorFor('display_name') && <p className="mt-1 text-xs text-red-600">{errorFor('display_name')}</p>}
          </div>
        )}

        <div>
          <label htmlFor="email" className="mb-1 block text-xs font-semibold text-slate-700">Email</label>
          <input
            id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com"
            aria-invalid={errorFor('email') ? true : undefined} className={field}
          />
          {errorFor('email') && <p className="mt-1 text-xs text-red-600">{errorFor('email')}</p>}
        </div>

        {mode === 'register' && (
          /*
           * COUNTRY — optional, and a plain labelled <select>, not the
           * CountrySelect the subscribe form uses.
           *
           * That component is built to sit INSIDE an email field: absolutely
           * positioned, its own text made transparent, a flag-and-code overlay
           * painted on top. It exists because the subscribe pill has no room
           * for a label. This form has a real <label> over every field, so the
           * same arrangement here would be a disguise over a control that did
           * not need one.
           *
           * Still a NATIVE select: 251 options need type-ahead, keyboard
           * paging, a screen reader that announces the list and, on a phone,
           * the OS wheel. The first option is disabled-and-selected because
           * HTML has no placeholder on a select — the network convention.
           *
           * Not preselected from the visitor's address. The API resolves that
           * country itself, server-side, and stores it in its own column; a
           * pre-filled answer here would turn a measurement into a claim the
           * member never made, which is the one distinction the two columns
           * exist to keep.
           */
          <div>
            <label htmlFor="country_code" className="mb-1 block text-xs font-semibold text-slate-700">
              Country <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <select id="country_code" name="country_code" defaultValue="" autoComplete="country" className={field}>
              <option value="" disabled>
                Select your country
              </option>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </select>
            {errorFor('country_code') && <p className="mt-1 text-xs text-red-600">{errorFor('country_code')}</p>}
            {!errorFor('country_code') && (
              <p className="mt-1 text-xs text-slate-400">Helps us send offers that are available where you are.</p>
            )}
          </div>
        )}

        <div>
          <label htmlFor="password" className="mb-1 block text-xs font-semibold text-slate-700">Password</label>
          {/* The register hint under this field spells the rule out in full,
              so the placeholder states the requirement only, not the advice. */}
          <input
            id="password" name="password" type="password" required
            minLength={mode === 'register' ? 6 : undefined}
            placeholder={mode === 'signin' ? 'Your password' : 'At least 6 characters'}
            autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
            aria-invalid={errorFor('password') ? true : undefined} className={field}
          />
          {errorFor('password') && <p className="mt-1 text-xs text-red-600">{errorFor('password')}</p>}
          {mode === 'register' && !errorFor('password') && (
            <p className="mt-1 text-xs text-slate-400">At least 6 characters — anything you'll remember.</p>
          )}
        </div>

        {mode === 'register' && (
          /*
           * MARKETING CONSENT — unticked by default, and that is the whole
           * point.
           *
           * Creating an account is not agreeing to be marketed to. Without this
           * box, verifying a registration would have started a promotional
           * email on its own, which is consent nobody gave. `defaultChecked` is
           * deliberately absent: a pre-ticked box is not opt-in, and under GDPR
           * it is not consent either.
           *
           * Optional, never blocking. The field is `sometimes|boolean` on the
           * server, so leaving it alone registers the account and simply records
           * no consent — which is what the promotion sweep reads as "do not
           * market to this person".
           */
          <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <input
              id="marketing_consent"
              name="marketing_consent"
              type="checkbox"
              value="1"
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-emerald-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
            />
            {/* Written inline rather than in constants/copy.ts: the convention
                there is for strings used more than once, and this appears on
                one form on one site. It names what arrives, says it is
                optional, and points at the opt-out — the three things consent
                has to be informed about to mean anything. */}
            <label htmlFor="marketing_consent" className="text-xs leading-relaxed text-slate-600">
              Email me casino bonus offers and promotions. Optional — you can leave this unticked and
              still use your account, and every email has a one-click unsubscribe link. See our{' '}
              <Link href="/privacy-policy" className="font-semibold text-emerald-700 underline underline-offset-2">
                Privacy Policy
              </Link>
              .
            </label>
          </div>
        )}

        {mode === 'register' && (
          /* Honeypot — inline styles, never a utility class: a Tailwind class
             that fails to generate turns this into a visible input that
             rejects real people as bots. That has happened on this project
             before, on the subscribe form. */
          <div aria-hidden style={{ position: 'absolute', left: '-9999px', width: 0, height: 0, overflow: 'hidden' }}>
            <label htmlFor="website">Website</label>
            <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
          </div>
        )}

        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}

        <button
          type="submit"
          disabled={busy}
          className="mt-1 inline-flex min-h-11 items-center justify-center rounded-full bg-emerald-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
        >
          {busy ? 'Working…' : mode === 'signin' ? 'Sign in' : 'Create account'}
        </button>
      </form>

      {/* Both modes, deliberately: with Google there is no difference between
          signing in and creating an account — the first press makes one, every
          press after it signs the same person in. Renders nothing when the site
          has no client id configured. */}
      <GoogleSignInButton next={next} />
    </div>
  )
}
