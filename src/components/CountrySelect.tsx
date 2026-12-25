'use client'

import { useEffect, useState } from 'react'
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

/**
 * The left padding an email field needs so its text clears the picker.
 *
 * Applied as an INLINE STYLE by every form, never as a class: a `pl-*` utility
 * and the site's own `px-*` are both padding utilities in one Tailwind layer,
 * so which wins is decided by their order in the generated stylesheet rather
 * than in the attribute. An inline style outranks both.
 */
export const PICKER_PAD = '4.5rem'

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
      // Pinned to the left INSIDE the field's own box. `z-10` because some
      // sites give the field a background, which would otherwise paint over
      // a picker that is earlier in the DOM.
      className={`absolute inset-y-0 left-0 z-10 flex items-center ${className}`}
      title="Country (optional)"
    >
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Country (optional)"
        // A FIXED width, sized to the overlay rather than to the options: a
        // `<select>` lays out its longest option even when the text is
        // transparent, which is how this once measured 307px. `h-full` so the
        // hit area is the field's full height — a thumb aiming at a flag.
        className="h-full w-[4.5rem] cursor-pointer appearance-none bg-transparent pl-3 pr-1 text-sm focus:outline-none"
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
          It inherits the field's own text colour unless a site says otherwise,
          which is what makes one component fit a dark site and a light one. */}
      <span
        aria-hidden
        className={`pointer-events-none absolute inset-y-0 left-0 flex items-center gap-1 pl-3 pr-1 text-sm ${labelClassName}`}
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
