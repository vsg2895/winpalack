'use client'

import { useEffect, useState } from 'react'
import { COUNTRIES, isKnownCountry } from '@shared/types/countries'

/**
 * The subscribe form's country picker: optional, and preselected from the
 * visitor's own address when that can be worked out.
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
 * A `<select>` shows the SAME text closed and open, so a list readable as
 * "Germany" would make the closed control ~200 characters wide at its worst
 * ("South Georgia & South Sandwich Islands") — inside a pill that also has to
 * hold an email field and a button. So the select's own text is made
 * transparent and a compact "flag + code" is painted over it.
 *
 * The select keeps every bit of its semantics: it is still focusable, still
 * announced, still the thing that receives the click. The overlay is
 * `aria-hidden` and `pointer-events-none`, so it is decoration over a real
 * control rather than a fake one. Each `<option>` sets its OWN colour and
 * background, because `color: transparent` would otherwise be inherited by the
 * popup and the list would be invisible.
 *
 * ── DETECTION LIVES HERE, NOT IN THE FORM ──────────────────────────────────
 *
 * So that adding this control to a site's form is one import and one tag, and
 * no site can end up with the picker but not the detection. It asks once,
 * after hydration, and only while the visitor has not already chosen — a
 * late-arriving answer must never overwrite a human's choice.
 *
 * Everything about it fails soft: no header, a non-answer, an offline fetch or
 * a country this list does not hold all leave the field on "not selected". The
 * field is optional, and a wrong preselection is worse than none.
 */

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
  /**
   * The select's own box, INCLUDING ITS WIDTH.
   *
   * The width has to come from the call site and cannot be defaulted beside
   * one: two width utilities on the same element are decided by their order
   * in the generated stylesheet, not by their order in this attribute, so a
   * site's `w-full sm:w-[4.75rem]` and a built-in `w-[4.75rem]` would fight
   * and the winner would be whichever Tailwind happened to emit last. One
   * class, no contest — hence the ternary below rather than a concatenation.
   *
   * Why a site passes its OWN breakpoint: these forms stack on a phone and
   * become a pill at `sm`, `min-[400px]`, `min-[25rem]` or `min-[26rem]`
   * depending on the site, and Tailwind generates classes by SCANNING THE
   * SOURCE — a template string built here from a prop produces no CSS at all.
   * So the literal lives where its form lives.
   */
  className = '',
  /** The overlay's colour, when the site's ground needs something other than inherit. */
  labelClassName = '',
  /**
   * A full-width row instead of the compact pill.
   *
   * For a STACKED form — the subscribe modal, a card whose fields are a
   * column — where there is room for the country's NAME and the compact
   * "flag + code" would read as a stray 76px box in a column of full-width
   * fields. In this mode the select shows its own text and the overlay is not
   * drawn at all, so it is an ordinary native control with nothing clever
   * about it. The compact mode exists only because a pill has to hold an
   * email field and a button beside this one.
   */
  wide = false,
}: {
  value: string
  onChange: (code: string) => void
  className?: string
  labelClassName?: string
  wide?: boolean
}) {
  // Whether detection has run, so it runs once per mount and never twice.
  const [asked, setAsked] = useState(false)

  useEffect(() => {
    if (asked || value) return
    setAsked(true)

    let live = true
    const ac = new AbortController()

    fetch('/api/visitor-country', { signal: ac.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { country?: string | null } | null) => {
        const code = data?.country ?? null
        // `live` because the visitor may have chosen one WHILE this was in
        // flight, and a late answer must never overwrite a human's choice.
        if (live && code && isKnownCountry(code)) onChange(code.toUpperCase())
      })
      .catch(() => {
        // Deliberately silent. No detection is a supported outcome, not a
        // failure worth a console entry on every offline visitor.
      })

    return () => {
      live = false
      ac.abort()
    }
  }, [asked, value, onChange])

  return (
    <span
      // `items-stretch` and `self-stretch`, NOT `items-center`: in a pill the
      // email field next to this is often taller than 44px (48px on several
      // sites), and a centred 44px picker beside a 48px field reads as a
      // crooked control rather than a smaller one. Stretching makes the
      // picker take the row's height whatever that turns out to be; the
      // overlay centres ITSELF with `inset-y-0`, so nothing here has to know
      // how tall the row ended up.
      className={wide ? 'relative block w-full' : 'relative inline-flex shrink-0 items-stretch self-stretch'}
      title="Country (optional)"
    >
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Country (optional)"
        // THE FIXED WIDTH IS LOAD-BEARING. A `<select>` sizes itself to its
        // LONGEST option, and transparent text is still laid out — so without
        // this the control measured 307px (the width of "South Georgia &
        // South Sandwich Islands") inside a 480px pill and squeezed the email
        // field to 32px. The overlay is what the width has to fit, and that
        // is a flag, two letters and a chevron.
        //
        // `appearance-none` drops the native arrow, which would otherwise sit
        // after invisible text and look detached from the overlay.
        className={
          wide
            ? `min-h-11 w-full cursor-pointer bg-transparent px-3 text-base focus:outline-none ${className}`
            : `min-h-11 shrink-0 cursor-pointer appearance-none bg-transparent pl-3 pr-2 text-sm focus:outline-none ${className || 'w-[4.75rem]'}`
        }
        // TRANSPARENT BY INLINE STYLE, NOT BY A CLASS, and that is not a
        // preference. `text-transparent` and the site's own `text-white` are
        // both text-colour utilities in the same Tailwind layer, so which one
        // wins is decided by their order in the generated stylesheet, not by
        // their order in this attribute — and `text-white` won, which put the
        // full "Country (optional)" back under the overlay and rendered as
        // "🌐ountry". An inline style outranks every class, so the closed
        // control cannot show its own text whatever a site passes in.
        // Each <option> sets its own colour below, so the POPUP is unaffected.
        // In `wide` mode there is no overlay, so the control shows its own
        // text and inherits its colour like any other field.
        style={wide ? undefined : { color: 'transparent' }}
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

      {/* What the visitor actually sees in the closed control. A globe while
          nothing is chosen, so the control reads as a country picker rather
          than as an empty box. Not drawn at all in `wide` mode, where the
          select shows its own text. */}
      {!wide && <span
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 left-0 flex items-center gap-1 pl-3 pr-2 text-sm ${labelClassName}`}
      >
        <span>{value ? flagOf(value) : '🌐'}</span>
        <span className="font-medium">{value || ''}</span>
        <svg viewBox="0 0 20 20" className="h-3 w-3 opacity-60" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 8l4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>}
    </span>
  )
}
