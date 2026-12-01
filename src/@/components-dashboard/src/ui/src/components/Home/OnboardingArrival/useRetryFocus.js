import { useCallback, useLayoutEffect, useRef } from 'react'

/**
 * Where the focus goes when an error notice closes after its «Try again» (product.md, Empty, loading, and error states): the notice
 * stays mounted and busy while the retry runs, and when it closes the focus returns to the step title (`targetRef`), but only if the
 * person did not move it meanwhile (a focused element other than the page body means they did).
 * `shown` is whether the notice is on screen; `retry` wraps the retry request, which resolves false when it failed again.
 */
export const useRetryFocus = (shown, targetRef) => {
  const armed = useRef(false)

  useLayoutEffect(() => {
    if (shown || !armed.current) return
    armed.current = false
    if (!document.activeElement || document.activeElement === document.body) targetRef.current?.focus()
  }, [shown, targetRef])

  return useCallback(async (request) => {
    armed.current = true
    const ok = await request()
    if (ok === false) armed.current = false
    return ok
  }, [])
}
