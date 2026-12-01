// Shared contract with the other Website settings repository. Keep the
// implementations and trackingDedup.test.js cases in sync.
const SCRIPT_BLOCKS = /<!--[\s\S]*?(?:-->|$)|<(script|style|textarea|template|noscript)(?=[\s>])((?:[^'">]|"[^"]*"|'[^']*')*)>([\s\S]*?)(<\/\1\s*>|$)|<\/?[A-Za-z][\w:-]*(?=[\s/>])(?:[^'">]|"[^"]*"|'[^']*')*>/gi
const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g
const SCRIPT_TYPES = /^(?:module|(?:text|application)\/(?:java|ecma)script)$/i
const SIMPLE_CALL = /(?:window\.)?(gtag|fbq)\s*\(\s*(['"])([^'"\\\r\n]*)\2\s*,\s*(['"])([^'"\\\r\n]*)\4\s*\)\s*(?:;|$)/y
const JS_STRINGS_OR_COMMENTS = /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|`(?:\\[\s\S]|[^`\\])*`|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g

const providerOf = (fn, method) => {
  if (fn === 'gtag' && method === 'config') return 'ga4'
  if (fn === 'fbq' && method === 'init') return 'meta'
}

const mentionsId = (text, id) => id && new RegExp(`(^|[^A-Za-z0-9_-])${id}($|[^A-Za-z0-9_-])`).test(text)

const scriptSource = (src) => {
  try {
    return new URL(src.replace(/&amp;/gi, '&'), 'https://storefront.invalid')
  } catch {
    return null
  }
}

const sdkProvider = (url) => {
  if (!url || !/^https?:$/.test(url.protocol) || url.hostname !== 'www.googletagmanager.com') return null
  if (url.pathname === '/gtag/js') return 'ga4'
  if (url.pathname === '/gtm.js') return 'gtm'
  return null
}

// Only rewrite a sequence of standalone calls whose literal arguments we can
// bound. A script with control flow, extra arguments or another construct is
// handled as a unit to avoid changing its control flow or unrelated behavior.
const simpleCalls = (script, ids) => {
  const cuts = []
  let offset = 0
  while (offset < script.length) {
    offset += /^\s*/.exec(script.slice(offset))[0].length
    if (offset === script.length) break
    SIMPLE_CALL.lastIndex = offset
    const call = SIMPLE_CALL.exec(script)
    if (!call) return null
    const provider = providerOf(call[1], call[3])
    if (provider && ids[provider] === call[5]) cuts.push({ provider, start: offset, end: SIMPLE_CALL.lastIndex })
    offset = SIMPLE_CALL.lastIndex
  }
  return cuts
}

const ambiguousProviders = (script, ids) => {
  // Ignore call-like text inside strings or comments. The quoted command and
  // ID are read from the original span after an actual call in the code.
  const withoutComments = script.replace(JS_STRINGS_OR_COMMENTS, token => token.startsWith('/') ? ' '.repeat(token.length) : token)
  const code = withoutComments.replace(JS_STRINGS_OR_COMMENTS, token => ' '.repeat(token.length))
  const providers = new Set()
  for (const call of code.matchAll(/\b(gtag|fbq)\s*\(/g)) {
    const args = withoutComments.slice(call.index + call[0].length)
    const command = /^\s*(['"])(config|init)\1\s*,\s*/.exec(args)
    const provider = command && providerOf(call[1], command[2])
    if (!provider || !ids[provider]) continue
    const target = args.slice(command[0].length)
    const literal = /^(['"])([^'"\\]*)\1\s*(?=[,)])/.exec(target)
    if (literal ? literal[2] === ids[provider] : mentionsId(withoutComments, ids[provider])) providers.add(provider)
  }
  if (mentionsId(withoutComments, ids.gtm) && /googletagmanager\.com\/gtm\.js|['"]gtm\.start['"]/.test(withoutComments)) providers.add('gtm')
  return providers
}

export const planSiteTracking = (custom, ids) => {
  const duplicates = new Set()
  const fromCustom = new Set()
  let metaSdk = false
  const head = custom?.head || ''
  const body = custom?.body || ''

  const changes = (html) => {
    const edits = []
    for (const match of html.matchAll(SCRIPT_BLOCKS)) {
      const [tag, element, attributes, script, close] = match
      const tagOffset = match.index
      if (element?.toLowerCase() !== 'script') continue
      const attrs = Object.fromEntries(Array.from(attributes.matchAll(ATTRIBUTE), ([, name, double, single, bare]) => [name.toLowerCase(), double ?? single ?? bare ?? '']))
      if (attrs.type && !SCRIPT_TYPES.test(attrs.type.trim())) continue
      if (attrs.src) {
        const url = scriptSource(attrs.src)
        if (url?.hostname === 'connect.facebook.net' && /\/fbevents\.js$/.test(url.pathname)) metaSdk = true
        const provider = sdkProvider(url)
        if (provider && ids[provider] && url.searchParams.get('id') === ids[provider]) {
          duplicates.add(provider)
          if (close) edits.push({ provider, start: tagOffset, end: tagOffset + tag.length })
          else fromCustom.add(provider)
        }
        continue
      }
      const cuts = close ? simpleCalls(script, ids) : null
      if (cuts) {
        const scriptOffset = tagOffset + tag.length - close.length - script.length
        for (const cut of cuts) {
          duplicates.add(cut.provider)
          edits.push({ provider: cut.provider, start: scriptOffset + cut.start, end: scriptOffset + cut.end })
        }
      } else {
        for (const provider of ambiguousProviders(script, ids)) {
          duplicates.add(provider)
          fromCustom.add(provider)
        }
      }
    }
    return edits
  }

  const headEdits = changes(head)
  const bodyEdits = changes(body)
  const apply = (html, edits) => {
    for (const edit of edits.slice().reverse()) {
      if (!fromCustom.has(edit.provider)) html = html.slice(0, edit.start) + html.slice(edit.end)
    }
    return html
  }
  return { head: apply(head, headEdits), body: apply(body, bodyEdits), duplicates, fromCustom, metaSdk }
}
