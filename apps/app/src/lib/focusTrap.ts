const TAB_STOPS = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])'

/** The elements inside `root` that Tab stops at, in document order; hidden and disabled ones are skipped. */
const tabStops = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>(TAB_STOPS)).filter(
    (element) => !element.hasAttribute("disabled") && element.getClientRects().length > 0
  )

/**
 * Web only. Moves keyboard focus into `root` and keeps Tab cycling inside it, as a dialog
 * drawn over a page that is still on screen must. Returns the undo.
 */
export const trapFocus = (root: HTMLElement) => {
  if (!root.contains(document.activeElement)) root.focus({ preventScroll: true })
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Tab") return
    const stops = tabStops(root)
    const first = stops[0]
    const last = stops.at(-1)
    if (first === undefined || last === undefined) return event.preventDefault()
    const active = document.activeElement
    const outside = active === root || !root.contains(active)
    if (outside || active === (event.shiftKey ? first : last)) {
      event.preventDefault()
      ;(event.shiftKey ? last : first).focus()
    }
  }
  document.addEventListener("keydown", onKeyDown)
  return () => document.removeEventListener("keydown", onKeyDown)
}

/**
 * Web only. Remembers what has keyboard focus (the button about to open a dialog) and returns
 * a way to hand focus back to it once the dialog has gone.
 */
export const rememberFocus = () => {
  const opener = document.activeElement
  return () => {
    if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
  }
}
