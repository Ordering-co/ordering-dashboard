import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useApi } from '../../../contexts/ApiContext'
import { useSession } from '../../../contexts/SessionContext'
import { createOnboardingApi } from '../../../utils/storeOnboardingApi'

// the private store's switch, shared by the onboarding arrival and Settings › Website & channels › «Who can see your store».
// `GET/PUT /store_preview` and `POST /store_preview/revoke` answer { private, token, has_password, password }. The store is private until its owner
// makes it public; the demo links carry ?preview=<token> while it is. `password` is the preview password for the owner: null when
// there is none or it was saved as a hash, absent with an api-core that does not send it yet. It lives in memory only.
//
// `privacy` is null until the GET answers, { private, token, hasPassword, password } once it is known, and { unknown: true } when it could not be read.
// Only a 404 (api-core without the endpoint yet) means public; any other failure is retried once and then stays unknown.

// A private store with no token has no link to share: it is not an answer this can use.
export const toStorePreview = result => (result && typeof result.private === 'boolean' && typeof result.token === 'string' && (!result.private || result.token)
  ? { private: result.private, token: result.token, hasPassword: result.has_password === true, password: result.password }
  : null)

// `unavailable`: the 404, so a screen can say the project has no such switch instead of showing a store that was made public.
export const PUBLIC_STORE = Object.freeze({ private: false, token: '', hasPassword: false, unavailable: true })
export const UNKNOWN_STORE = Object.freeze({ unknown: true })

// A change made here (Settings) reaches the arrival that is mounted, which caches the privacy.
const listeners = new Set()
export const onStorePreviewChange = listener => { listeners.add(listener); return () => listeners.delete(listener) }

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

/**
 * A private preview only has a shareable URL when both the token and an HTTPS address are available.
 * Public and unknown privacy keep the configured URL. Only a known HTTP address can show the HTTPS recovery message.
 */
export const getStorePreviewLink = (url, privacy) => {
  if (privacy?.private !== true) return { url }
  if (typeof url !== 'string' || typeof privacy.token !== 'string' || !privacy.token.trim()) return { url: null }
  try {
    const link = new URL(url)
    if (link.username || link.password) return { url: null }
    if (link.protocol === 'http:') return { url: null, requiresHttps: true }
    if (link.protocol !== 'https:') return { url: null }
    link.searchParams.set('preview', privacy.token)
    return { url: link.href }
  } catch { return { url: null } }
}

export const storePreviewUrl = (url, privacy) => getStorePreviewLink(url, privacy).url

export const storePreviewHttpsLabel = t => t('STORE_PREVIEW_HTTPS_REQUIRED', 'Enable HTTPS on this website to use its private preview link.')

/** GET store_preview. `request` is createOnboardingApi().request; `wait` is how the single retry waits (a malformed 200 is retried too). Never rejects. */
export const readStorePreview = async (request, { signal, wait = sleep } = {}) => {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const privacy = toStorePreview(await request('/store_preview', { signal }))
      if (privacy) return privacy
      throw new Error('invalid_response')
    } catch (error) {
      if (error?.status === 404) return PUBLIC_STORE
      if (signal?.aborted) return UNKNOWN_STORE
      if (attempt === 0) await wait(300)
    }
  }
  return UNKNOWN_STORE
}

/** PUT store_preview / POST store_preview/revoke: the new privacy, or a rejection (api-core refused, or an answer that is not a privacy). */
export const changeStorePreview = async (request, path, options) => {
  const privacy = toStorePreview(await request(path, options))
  if (!privacy) throw new Error('invalid_response')
  return privacy
}

/**
 * The store's privacy for a screen that is not the arrival (Settings). `status` is `loading` | `private` | `public` | `unavailable` (404) | `unknown`;
 * `update({ private?, password? })` and `revoke()` reject when api-core refuses; `retry()` reads again after `unknown`.
 */
export const useStorePreview = (enabled = true) => {
  const [ordering] = useApi()
  const [{ token }] = useSession()
  const [snapshot, setSnapshot] = useState(null)
  const aborter = useRef(null)
  const root = ordering.root

  const request = useCallback((signal) => createOnboardingApi({ root, token, signal }).request, [root, token])
  const privacy = enabled && snapshot?.request === request ? snapshot.privacy : null

  const load = useCallback(() => {
    aborter.current?.abort()
    const controller = new AbortController()
    aborter.current = controller
    setSnapshot(null)
    readStorePreview(request(controller.signal), { signal: controller.signal }).then(value => { if (!controller.signal.aborted) setSnapshot({ request, privacy: value }) })
  }, [request])

  useEffect(() => {
    if (!enabled) return
    const unsubscribe = onStorePreviewChange(value => {
      aborter.current?.abort()
      setSnapshot({ request, privacy: value })
    })
    load()
    return () => {
      unsubscribe()
      aborter.current?.abort()
    }
  }, [enabled, load, request])

  const change = useCallback(async (path, options) => {
    const next = await changeStorePreview(request(), path, options)
    setSnapshot({ request, privacy: next })
    listeners.forEach(listener => listener(next))
  }, [request])
  const update = useCallback(body => change('/store_preview', { method: 'PUT', body }), [change])
  const revoke = useCallback(() => change('/store_preview/revoke', { method: 'POST' }), [change])

  const status = privacy === null ? 'loading' : privacy.unknown ? 'unknown' : privacy.unavailable ? 'unavailable' : privacy.private ? 'private' : 'public'
  return useMemo(() => ({ privacy, status, token: privacy?.token || null, hasPassword: privacy?.hasPassword === true, update, revoke, retry: load }), [privacy, status, update, revoke, load])
}
