'use client'

import { useEffect, useRef, useState } from 'react'
import { COUNTRIES, isKnownCountry } from '@shared/types/countries'

/**
 * The subscribe form's country picker: optional, preselected from the
 * visitor's own address, and drawn INSIDE the email field.
 *
 * ── IT IS POSITIONED INSIDE THE INPUT, NOT BESIDE IT ───────────────────────
 *
 * It used to be a flex sibling of the field. That looked right on the two or
 * three sites whose form is ONE pill holding the field and the button, and
 * wrong on every site where the field carries its own border: the picker
 * floated in the gap between the field and the button, attached to neither,
 * and on the narrow forms it overlapped the button.
 *
 * So it is absolutely positioned against a wrapper that sits around the field,
 * and the field is given left padding to clear it. The field keeps its own
 * border, radius and background — whatever those are on this site — and the
 * picker is simply inside them. One behaviour for all 31 designs, at every
 * width, with nothing per-site to keep in step.
 *
 * {@see PICKER_PAD}, which is the matching padding and the single place the
 * two halves of that arrangement agree on a number.
 *
 * ── IT IS A REAL `<select>` ────────────────────────────────────────────────
 *
 * Not a custom listbox. 251 options need type-ahead, keyboard paging, a screen
 * reader that announces the list and, on a phone, the OS wheel — all of which
 * a native control has and a div-with-ARIA has to re-earn. The only thing lost
 * is control over the popup's appearance, which is a price worth paying for a
 * field most visitors will skip.
 *
 * ── WHY THE LABEL IS DRAWN ON TOP OF IT ────────────────────────────────────
 *
 * A `<select>` shows the SAME text closed and open and SIZES ITSELF TO ITS
 * LONGEST OPTION — "South Georgia & South Sandwich Islands" is 307px. Inside
 * an email field that is not an option, so the select's own text is made
 * transparent and a compact "flag + code" is painted over it.
 *
 * The select keeps every bit of its semantics: still focusable, still
 * announced, still the thing that receives the click. The overlay is
 * `aria-hidden` and `pointer-events-none`, so it is decoration over a real
 * control rather than a fake one. Each `<option>` sets its OWN colour and
 * background, because `color: transparent` would otherwise be inherited by the
 * popup and the list would be invisible.
 *
 * ── AND WHY IT TAKES ITS COLOUR OFF THE FIELD AT RUNTIME ───────────────────
 *
 * The overlay has to look like the field's own text, and it CANNOT get there
 * by inheritance: the field is its SIBLING, not its ancestor, so what the
 * overlay inherits is whatever colour the surrounding section sets. That is
 * the same colour on most of these designs, which is why this looked right
 * everywhere it was checked — and wrong on every form whose field inverts its
 * ground against the page. Measured in a browser on 2026-12-25: bigbrightday's
 * navy bar drew it at 1.16:1, roulettingo 1.14:1, spinsunny 1.00:1 (the exact
 * background colour), starspinly 1.07:1, winpalack's footer bar 1.17:1. The
 * globe survives because an emoji carries its own colour; the country code and
 * the chevron do not, so a visitor whose country WAS detected saw an empty box.
 *
 * So the colour is read off the field itself, once, after mount. A site that
 * wants something else passes `labelClassName`, and then this does not run at
 * all — a class the site chose must not be overridden by an inline style it
 * cannot outrank.
 *
 * ── DETECTION LIVES HERE, NOT IN THE FORM ──────────────────────────────────
 *
 * So that adding this control to a site's form is one import and one tag, and
 * no site can end up with the picker but not the detection. It asks once,
 * after hydration, and only while the visitor has not already chosen — a
 * late-arriving answer must never overwrite a human's choice.
 *
 * ── AND IT RUNS ON MOUNT, WITH NO STATE AND NO DEPENDENCIES ────────────────
 *
 * That is the whole point of the shape below, and it is not style.
 *
 * "Asked already" used to be STATE, and `asked` was in this effect's
 * dependency array — so the effect set a value it depended on. React reacted
 * the way it is supposed to: the state change re-ran the effect, and before a
 * re-run it runs the PREVIOUS CLEANUP, which is the line that calls
 * `ac.abort()`. The fetch was therefore cancelled microseconds after it
 * started, on every mount, on every site. In Chrome against production it read
 * `GET /api/visitor-country net::ERR_ABORTED`, and the picker never
 * preselected anything although the endpoint answered `{"country":"AM"}`
 * correctly to curl from the same machine.
 *
 * So: no state, an empty dependency array, and what the effect needs to read
 * at the END of the request lives in a ref. A caller that passes an inline
 * `onChange` cannot re-trigger it either, which the dependency array could
 * never have survived. There is no AbortController anywhere in this file for
 * the same reason — see `ask()`, which also makes two pickers on one page cost
 * one request rather than two.
 *
 * Everything about it fails soft: no header, a non-answer, an offline fetch or
 * a country this list does not hold all leave the field on "not selected". The
 * field is optional, and a wrong preselection is worse than none.
 *
 * ── WHAT IT COSTS A SITE ───────────────────────────────────────────────────
 *
 * One request per visitor per week, and nothing on the page waits for it.
 *
 * A detected country is kept in `localStorage` for seven days, so every later
 * page and every return visit inside that week preselects from memory with no
 * network at all. A NON-answer is not stored: that case is already covered by
 * the route's own `Cache-Control: private, max-age=300`, which stops a visitor
 * the provider cannot place from asking again on every page, while expiring
 * soon enough that turning Cloudflare's own geolocation on takes effect the
 * same afternoon instead of a week later.
 */

/**
 * The left padding an email field needs so its text clears the picker.
 *
 * It stays 4.5rem. What changed on 2026-12-26 is where the picker sits INSIDE
 * that space: its own inset went from `pl-3` to `pl-2`. With a country chosen
 * the overlay is flag + code + chevron, and measured on a running page that
 * left FIVE pixels between the chevron and the placeholder — the two read as
 * one run of text. Moving the picker 4px left opens that to ~9px without
 * moving the placeholder, so no form's padding had to change and no site's
 * field geometry moved.
 *
 * Applied as an INLINE STYLE by every form, never as a class: a `pl-*` utility
 * and the site's own `px-*` are both padding utilities in one Tailwind layer,
 * so which wins is decided by their order in the generated stylesheet rather
 * than in the attribute. An inline style outranks both.
 */
export const PICKER_PAD = '4.5rem'

/**
 * Where a detected country is remembered, and for how long.
 *
 * Seven days — the same window the platform's provider caches an address for,
 * so the two layers expire together and nobody is preselected from an answer
 * the server itself has already forgotten.
 *
 * `localStorage` is per origin, so each site remembers its own visitors and
 * nothing is shared between them. Every access is wrapped: in a private window
 * the accessor itself can throw, and detection must degrade to "ask again",
 * never to a broken form.
 */
const REMEMBER_KEY = 'visitor-country'
const REMEMBER_MS = 7 * 24 * 60 * 60 * 1000

function remembered(): string | null {
  try {
    const raw = window.localStorage.getItem(REMEMBER_KEY)
    if (!raw) return null

    const { code, at } = JSON.parse(raw) as { code?: unknown; at?: unknown }
    if (typeof code !== 'string' || typeof at !== 'number') return null
    if (Date.now() - at > REMEMBER_MS) return null

    return isKnownCountry(code) ? code : null
  } catch {
    return null
  }
}

function remember(code: string): void {
  try {
    window.localStorage.setItem(REMEMBER_KEY, JSON.stringify({ code, at: Date.now() }))
  } catch {
    // Private browsing, or a full store. Detection still works; it is simply
    // asked again next time, which is the behaviour this replaced anyway.
  }
}

/**
 * The answer for this page, asked for ONCE however many pickers mount.
 *
 * Thirteen sites render the subscribe form TWICE from `layout.tsx` - once for
 * the header row, once for the narrow layout - and React mounts BOTH of them,
 * including the one whose classes hide it. Two instances mounting in the same
 * commit each found an empty store and each asked the network: two requests
 * for one visitor, and on the platform path two lookups where the whole design
 * is built on there being at most one.
 *
 * So the PROMISE is shared, not the result. Whoever mounts first starts the
 * request, anyone mounting while it is in flight awaits that same one, and it
 * is kept once settled, so a picker mounted later - by winpalack's modal, or
 * by a client-side navigation - reads the answer instead of asking again.
 *
 * There is NO AbortController here, and that is deliberate. A cancellation is
 * what broke this in the first place (see the docblock), the body is a dozen
 * bytes, and an instance that unmounts mid-flight must not take the answer
 * away from the siblings still on the page. Unmounting stops a picker
 * APPLYING an answer; it does not stop the asking.
 */
let asking: Promise<string | null> | null = null

function ask(): Promise<string | null> {
  if (!asking) {
    asking = fetch('/api/visitor-country')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { country?: string | null } | null) => {
        const code = data?.country?.trim().toUpperCase() ?? null
        if (!code || !isKnownCountry(code)) return null

        // Remembered whether or not a picker applies it: it is what the
        // network said about this visitor, which a choice of theirs does not
        // change.
        remember(code)

        return code
      })
      .catch(() => {
        // Deliberately silent. No detection is a supported outcome, not a
        // failure worth a console entry on every offline visitor.
        return null
      })
  }

  return asking
}

/** The regional-indicator pair for a code, or '' when there is nothing to draw. */
function flagOf(code: string): string {
  if (!/^[A-Za-z]{2}$/.test(code)) return ''

  return String.fromCodePoint(
    ...code
      .toUpperCase()
      .split('')
      .map((c) => 0x1f1e6 + (c.charCodeAt(0) - 65)),
  )
}

export default function CountrySelect({
  value,
  onChange,
  /** Extra classes for the picker's box — a site rarely needs any. */
  className = '',
  /** The overlay's colour, when inheriting from the field is not right. */
  labelClassName = '',
}: {
  value: string
  onChange: (code: string) => void
  className?: string
  labelClassName?: string
}) {
  /*
   * What the detection below reads when its answer finally lands.
   *
   * A ref and not the props themselves, because that effect must run ONCE on
   * mount — see the note in the docblock about the abort it caused when these
   * were dependencies.
   */
  const latest = useRef({ value, onChange })
  latest.current = { value, onChange }

  // The field's own text colour, copied onto the overlay. Null until it has
  // been read, and null forever when the site passed a colour of its own.
  const hostRef = useRef<HTMLSpanElement>(null)
  const [fieldInk, setFieldInk] = useState<string | null>(null)

  useEffect(() => {
    if (labelClassName) return

    // The field is the picker's sibling: same wrapper, next element along.
    const field = hostRef.current?.parentElement?.querySelector('input')
    if (!field) return

    const ink = getComputedStyle(field).color
    if (ink) setFieldInk(ink)
  }, [labelClassName])

  useEffect(() => {
    // Never over a choice the visitor has already made.
    if (latest.current.value) return

    // This week's answer, if this browser still holds one. No network at all.
    const known = remembered()

    if (known) {
      latest.current.onChange(known)

      return
    }

    let live = true

    void ask().then((code) => {
      if (!live || !code) return

      // Re-read, because the visitor may have chosen one WHILE this was in
      // flight, and a late answer must never overwrite a human's choice.
      if (!latest.current.value) latest.current.onChange(code)
    })

    return () => {
      live = false
    }
    // ONCE on mount. Anything else asks again — see the docblock.
  }, [])

  return (
    <span
      ref={hostRef}
      // Pinned to the left INSIDE the field's own box. `z-10` because some
      // sites give the field a background, which would otherwise paint over
      // a picker that is earlier in the DOM.
      className={`absolute inset-y-0 left-0 z-10 flex items-center ${className}`}
      /*
       * NO `title` HERE. It used to carry "Country (optional)" — the same
       * string the <select> below already has as its `aria-label` and as its
       * first <option>. A title on a wrapper is not an accessible name for the
       * control inside it; it only added a second tooltip over the picker and
       * a second copy of the phrase to anything reading the page as text,
       * which is how this read as two country pickers where there is one.
       */
    >
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Country (optional)"
        // A FIXED width, sized to the overlay rather than to the options: a
        // `<select>` lays out its longest option even when the text is
        // transparent, which is how this once measured 307px. `h-full` so the
        // hit area is the field's full height — a thumb aiming at a flag.
        className="h-full w-[4.5rem] cursor-pointer appearance-none bg-transparent pl-2 pr-1 text-sm focus:outline-none"
        // TRANSPARENT BY INLINE STYLE, NOT BY A CLASS, and that is not a
        // preference. `text-transparent` and a site's own `text-white` are
        // both text-colour utilities in the same Tailwind layer, so the winner
        // is decided by their order in the generated stylesheet — and the
        // site's colour won, which put the full "Country (optional)" back
        // under the overlay and rendered as "🌐ountry". An inline style
        // outranks every class. Each <option> sets its own colour below, so
        // the POPUP is unaffected.
        style={{ color: 'transparent' }}
      >
        <option value="" style={{ color: '#111827', background: '#ffffff' }}>
          Country (optional)
        </option>
        {COUNTRIES.map((c) => (
          <option key={c.code} value={c.code} style={{ color: '#111827', background: '#ffffff' }}>
            {flagOf(c.code)} {c.name}
          </option>
        ))}
      </select>

      {/* What the visitor actually sees. A globe while nothing is chosen, so
          the control reads as a country picker rather than as an empty box.
          It is painted in the FIELD's text colour, read off the field above,
          which is what makes one component fit a dark site and a light one.
          Until that read lands it keeps the inherited colour, which is the
          right colour on most of these designs and wrong on none of them for
          longer than a frame. */}
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 left-0 flex items-center gap-1 pl-2 pr-1 text-sm ${labelClassName}`}
        style={fieldInk ? { color: fieldInk } : undefined}
      >
        <span>{value ? flagOf(value) : '🌐'}</span>
        <span className="font-medium">{value || ''}</span>
        <svg viewBox="0 0 20 20" className="h-3 w-3 opacity-60" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 8l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </span>
  )
}
