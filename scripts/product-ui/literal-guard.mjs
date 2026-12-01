/**
 * Literal guard for new pilot code (orders pilot, Part 2, wave 4).
 *
 * New product code reads every color, size, space, weight, line height and
 * duration from a variable: --od-* (release) or --od-x-* (candidates, in
 * src/brand/candidates.css). This scanner reports literal values so the test
 * can fail on them. It is deliberately strict:
 *
 *  - CSS: every declaration value is checked. Breakpoints in @media/@container
 *    preludes are the only lengths allowed (a var() cannot go there).
 *  - JS/JSX: string literals with colors or lengths, and numeric inline styles
 *    on size properties.
 *
 * Allowed without a variable: 0, percentages, fr, viewport units (layout, not
 * design values), unitless multipliers inside calc(), flex factors,
 * opacity, and keywords (transparent, currentColor, inherit, none, auto…).
 *
 * redesign W0-5 (T0-17): z-index is no longer in that list. It reads the layer
 * scale (--od-x-layer-*, src/brand/candidates.css): `var(--od-x-layer-<role>)`,
 * `calc(var(--od-x-layer-<role>) + n)` (also `- n`, `* -1`), the overlay
 * registry's `var(--od-dialog-layer)`, or the keywords auto / inherit / initial /
 * unset / revert. Any number (0 and -1 included) is a finding.
 */

import { parseSync, traverse } from '@babel/core'

const COLOR_NAMES = [
  'white', 'black', 'red', 'green', 'blue', 'gray', 'grey', 'orange', 'yellow',
  'pink', 'purple', 'silver', 'navy', 'teal', 'maroon', 'olive', 'lime', 'aqua', 'fuchsia'
]
const HEX = /#[0-9a-f]{3,8}\b/i
const COLOR_FN = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i
const NAMED = new RegExp(`(^|[\\s,(:])(${COLOR_NAMES.join('|')})(?=$|[\\s,);!])`, 'i')
const LENGTH = /(^|[^\w-])-?(?:\d*\.)?\d+(px|rem|em|pt|pc|cm|mm|in|q|ex|ch|ms|s)\b/i
// Unitless numbers are fine for these properties (they are not design values).
const UNITLESS_OK = /^(flex|flex-grow|flex-shrink|order|opacity|scale|grid-row|grid-column|grid-area|counter-increment|counter-reset|tab-size|orphans|widows|-webkit-line-clamp|line-clamp|animation-iteration-count|fill-opacity|stroke-opacity|aspect-ratio)$/i
// Unitless numbers that ARE design values and must come from a token.
const UNITLESS_TOKENISED = /^(font-weight|line-height|letter-spacing|stroke-width)$/i
const BRAND_VAR = 'var\\(--od-[\\w-]+(?:,\\s*0px\\s*)?\\)'
const FACTOR = '[+-]?(?:\\d*\\.)?\\d+'
const SCALED_TOKEN = `(?:${BRAND_VAR}(?:\\s*\\*\\s*${FACTOR})?|${FACTOR}\\s*\\*\\s*${BRAND_VAR})`
const TOKEN_CALC = new RegExp(`^calc\\(\\s*${SCALED_TOKEN}(?:\\s+[+-]\\s+${SCALED_TOKEN})*\\s*\\)$`, 'i')
const ZERO_PX_FALLBACK = /(?<![\w\\\u0080-\uFFFF-])(var\(--od-[\w-]+,\s*)0px(?=\s*\))/gi

// redesign W0-5 (T0-17): the only z-index values governed code may hold.
const LAYER_ROLE = '(?:raised|sticky|chrome|drawer|overlay|notice)'
const Z_INDEX_OK = new RegExp(
  `^(?:auto|inherit|initial|unset|revert|var\\(--od-x-layer-${LAYER_ROLE}\\)|var\\(--od-dialog-layer\\)` +
  `|calc\\(\\s*var\\(--od-x-layer-${LAYER_ROLE}\\)\\s*(?:[+-]\\s*\\d+|\\*\\s*-1)\\s*\\))$`, 'i')

const lineOf = (text, index) => text.slice(0, index).split('\n').length

const stripCssComments = text => text.replace(/\/\*[\s\S]*?\*\//g, match => match.replace(/[^\n]/g, ' '))

const checkValue = (property, value) => {
  if (/^z-index$/i.test(property)) return Z_INDEX_OK.test(value.trim()) ? null : 'literal z-index'
  const clean = value
    .replace(/url\([^)]*\)/gi, 'url()')
    .replace(ZERO_PX_FALLBACK, (_, prefix) => prefix + '0')
    .replace(/var\(--[\w-]+/g, 'var(--x')
    .trim()
  if (HEX.test(clean)) return 'hex color'
  if (COLOR_FN.test(clean)) return 'color function'
  if (NAMED.test(clean)) return 'named color'
  if (LENGTH.test(clean)) return 'literal length or duration'
  if (UNITLESS_TOKENISED.test(property) && !TOKEN_CALC.test(value)) {
    const withoutVars = clean.replace(/var\([^)]*\)/g, '')
    if (/(^|[^\w-])(?:\d*\.)?\d+\b/.test(withoutVars) && !/^(normal|inherit|initial|unset)$/i.test(withoutVars)) {
      return `literal ${property}`
    }
  }
  return null
}

/** Scans plain CSS. Returns [{ line, property, value, reason }]. */
export const scanCss = source => {
  const text = stripCssComments(source)
  const findings = []
  let depth = 0
  let start = 0
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (char === '{') {
      depth += 1
      start = index + 1
    } else if (char === ';' || char === '}') {
      const segment = text.slice(start, index)
      const colon = segment.indexOf(':')
      if (depth > 0 && colon > -1) {
        const property = segment.slice(0, colon).trim()
        const value = segment.slice(colon + 1).replace(/!important/i, '').trim()
        // Custom property declarations are checked like any other value.
        if (/^[-\w]+$/.test(property) && !/^@/.test(property)) {
          const reason = checkValue(property, value)
          const offset = start + segment.indexOf(property)
          if (reason) findings.push({ line: lineOf(text, offset), property, value, reason })
        }
      }
      if (char === '}') depth = Math.max(0, depth - 1)
      start = index + 1
    }
  }
  return findings
}

const SIZE_PROPS = 'width|height|minWidth|minHeight|maxWidth|maxHeight|inlineSize|blockSize|minInlineSize|minBlockSize|maxInlineSize|maxBlockSize|margin|marginTop|marginBottom|marginLeft|marginRight|marginInline|marginBlock|marginInlineStart|marginInlineEnd|marginBlockStart|marginBlockEnd|padding|paddingTop|paddingBottom|paddingLeft|paddingRight|paddingInline|paddingBlock|paddingInlineStart|paddingInlineEnd|paddingBlockStart|paddingBlockEnd|gap|rowGap|columnGap|top|left|right|bottom|inset|insetInline|insetBlock|insetInlineStart|insetInlineEnd|fontSize|lineHeight|letterSpacing|fontWeight|borderRadius|borderWidth'
const NUMERIC_STYLE = new RegExp(`\\b(${SIZE_PROPS})\\s*:\\s*-?(?:\\d*\\.)?[1-9]\\d*`, 'g')
// zIndex numbers in inline styles, including zero and negative values.
const NUMERIC_Z_INDEX = /\bzIndex\s*:\s*['"]?-?\d+/g
const STRING_LITERAL = /(['"`])((?:\\.|(?!\1)[^\\])*)\1/g
const LAYOUT_DIMENSION = new RegExp(
  `\\b(?:${SIZE_PROPS})\\s*(:\\s*[+-]?(?:\\d*\\.)?\\d+(?:%|[dls]?v(?:w|h|i|b|min|max)|fr))(?![\\w.-])`, 'g')
const BREAKPOINT_PRELUDE = /(?:^|[;{}])\s*@(?:media|container)(?![\w-])([^;{}]*)(?=\{)/gi
const SIZE_FEATURE = '(?:(?:device-)?(?:width|height)|inline-size|block-size)'
const CSS_NUMBER = '[+-]?(?:\\d*\\.)?\\d+(?:e[+-]?\\d+)?'
const FIXED_SIZE_UNIT = 'px|rem|em|pt|pc|cm|mm|in|q|ex|ch'
const BREAKPOINT_LENGTH = new RegExp(`(?<![\\w.-])${CSS_NUMBER}(?:${FIXED_SIZE_UNIT})(?![\\w-])`, 'gi')
const SIZE_UNIT = `(?:${FIXED_SIZE_UNIT}|[dls]?v(?:w|h|i|b|min|max))`
const SIZE_VALUE = `(?:${CSS_NUMBER}${SIZE_UNIT}|[+-]?0(?:\\.0+)?)`
const RANGE_OPERATOR = '(?:[<>]=?|=)'
const SIZE_QUERY = new RegExp(
  `^(?:(?:min-|max-)?${SIZE_FEATURE}\\s*:\\s*${SIZE_VALUE}` +
  `|${SIZE_FEATURE}\\s*${RANGE_OPERATOR}\\s*${SIZE_VALUE}` +
  `|${SIZE_VALUE}\\s*${RANGE_OPERATOR}\\s*${SIZE_FEATURE}` +
  `|${SIZE_VALUE}\\s*([<>])=?\\s*${SIZE_FEATURE}\\s*\\1=?\\s*${SIZE_VALUE})$`, 'i')
const MATH_TERM = `${CSS_NUMBER}(?:${SIZE_UNIT})?`
const MATH_EXPRESSION = new RegExp(`^${MATH_TERM}(?:(?:\\s+[+-]\\s+|\\s*[*/]\\s*)${MATH_TERM})*$`, 'i')
const blank = text => text.replace(/[^\n]/g, ' ')

const isSizeQuery = feature => {
  // Collapse balanced CSS math from the innermost expression outward so each
  // operand can be checked without treating arbitrary text as a breakpoint.
  let query = feature
  let previous
  do {
    previous = query
    query = query.replace(/(?<![\w-])(?:(calc|min|max|clamp))?\(([^()]*)\)/gi, (match, fn, inner) => {
      const args = inner.split(',').map(arg => arg.trim())
      const name = fn?.toLowerCase()
      const validCount = name === 'clamp' ? args.length === 3 : name === 'min' || name === 'max' || args.length === 1
      return validCount && args.every(arg => MATH_EXPRESSION.test(arg)) ? '0px' : match
    })
  } while (previous !== query)
  return SIZE_QUERY.test(query.trim())
}

const breakpointFeatures = prelude => {
  if (/(?:^|[^\w-])(?:and|or|not)\s*$|,\s*$/i.test(prelude)) return []
  const stack = []
  const features = []
  for (const { 0: char, index } of prelude.matchAll(/[()]/g)) {
    if (char === '(') {
      const inFunction = stack.at(-1)?.inFunction || /[\w-]/.test(prelude[index - 1] ?? '')
      stack.push({ start: index + 1, inFunction })
    } else {
      const open = stack.pop()
      if (!open) return []
      const feature = prelude.slice(open.start, index)
      if (!open.inFunction && isSizeQuery(feature)) features.push([open.start, feature])
    }
  }
  return stack.length ? [] : features
}

const maskRanges = (text, ranges) => {
  let result = ''
  let end = 0
  for (const [start, stop] of ranges.sort(([a], [b]) => a - b)) {
    if (stop <= end) continue
    result += text.slice(end, Math.max(start, end)) + blank(text.slice(Math.max(start, end), stop))
    end = stop
  }
  return result + text.slice(end)
}

// Use syntax ranges for the exceptions. A colon in a CSS literal and a JS modulo
// expression can look identical to NUMERIC_STYLE. Keep the existing finding granularity.
const jsExemptions = (source, text) => {
  const templates = new Map()
  const breakpoints = []
  if (!/\bt\s*\(|@(?:media|container)\b/i.test(text) && text.search(LAYOUT_DIMENSION) < 0) {
    return { checked: text, templates, breakpoints }
  }
  let ast
  try {
    ast = parseSync(source, { babelrc: false, configFile: false, parserOpts: { plugins: ['jsx'] } })
  } catch {
    // Keep the original scan for fragments and files Babel cannot parse.
    return { checked: text, templates, breakpoints }
  }
  const ranges = []
  const inspectCss = (start, end) => {
    const value = text.slice(start, end)
    for (const match of value.matchAll(LAYOUT_DIMENSION)) {
      const stop = start + match.index + match[0].length
      ranges.push([stop - match[1].length + 1, stop])
    }
    for (const prelude of value.matchAll(BREAKPOINT_PRELUDE)) {
      const conditionsStart = start + prelude.index + prelude[0].length - prelude[1].length
      for (const [featureStart, feature] of breakpointFeatures(prelude[1])) {
        for (const length of feature.matchAll(BREAKPOINT_LENGTH)) {
          const offset = conditionsStart + featureStart + length.index
          ranges.push([offset, offset + length[0].length])
          breakpoints.push(offset)
        }
      }
    }
  }
  traverse(ast, {
    noScope: true,
    CallExpression ({ node }) {
      if (node.callee.type !== 'Identifier' || node.callee.name !== 't') return
      for (const arg of node.arguments.slice(0, 2)) {
        if (arg.type === 'StringLiteral') ranges.push([arg.start + 1, arg.end - 1])
        if (arg.type === 'TemplateLiteral' && arg.expressions.length === 0) {
          ranges.push([arg.start + 1, arg.end - 1])
        }
      }
    },
    StringLiteral ({ node }) {
      inspectCss(node.start + 1, node.end - 1)
    },
    TemplateLiteral ({ node, parent }) {
      const start = node.quasis[0].start
      const interpolations = []
      for (let i = 0; i < node.expressions.length; i += 1) {
        interpolations.push([node.quasis[i].end - start, node.quasis[i + 1].start - start])
      }
      const isCss = parent.type === 'TaggedTemplateExpression' && parent.tag.type === 'Identifier' && parent.tag.name === 'css'
      templates.set(start, { end: node.quasis.at(-1).end, interpolations, isCss })
    },
    TemplateElement ({ node }) {
      inspectCss(node.start, node.end)
    }
  })
  return { checked: maskRanges(text, ranges), templates, breakpoints }
}

const checkCssFallback = (text, start, end, templates) => {
  const template = templates.get(start)
  const checkRange = (from, to, interpolations = []) =>
    scanCss(`{${maskRanges(text.slice(from, to), interpolations)}}`)[0]?.reason
  const reason = checkRange(start, template?.end ?? end, template?.interpolations)
  if (reason || !template) return reason

  // The parent scan masked every interpolation. Check descendant CSS tags
  // independently so their declarations can retain the same coarse finding.
  for (const [nestedStart, nested] of templates) {
    if (nested.isCss && nestedStart > start && nested.end < template.end) {
      const nestedReason = checkRange(nestedStart, nested.end, nested.interpolations)
      if (nestedReason) return nestedReason
    }
  }
}

/** Scans JS/JSX source for literal colors and sizes. */
export const scanJs = source => {
  const text = source
    .replace(/\/\*[\s\S]*?\*\//g, match => match.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:])\/\/.*$/gm, (match, lead) => lead + ' '.repeat(match.length - lead.length))
  const strings = []
  for (const match of text.matchAll(STRING_LITERAL)) {
    const value = match[2]
    // import specifiers and test ids are not values
    if (/^[./~@]/.test(value) && !/\s/.test(value)) continue
    const reason = checkJsString(value)
    if (reason) strings.push({ match, reason })
  }
  const numericStyles = [...text.matchAll(NUMERIC_STYLE)]
  const zIndexes = [...text.matchAll(NUMERIC_Z_INDEX)]
  // Exemptions only apply to findings the literal scan already recognized.
  if (!strings.length && !numericStyles.length && !zIndexes.length) return []

  const { checked, templates, breakpoints } = jsExemptions(source, text)
  const findings = []
  for (const { match, reason: originalReason } of strings) {
    let value = match[2]
    const start = match.index + 1
    const end = match.index + match[0].length - 1
    const candidate = checked.slice(start, end)
    let reason = candidate === value ? originalReason : checkJsString(candidate)
    // A prelude used to claim the string finding even if the same CSS also
    // contained a literal weight, line height or duration. Keep that finding.
    if (!reason && breakpoints.some(offset => offset >= start && offset < end)) {
      // The legacy string match can stop at a nested backtick. Use the AST's
      // complete template span for this CSS-only fallback.
      const template = templates.get(start)
      reason = checkCssFallback(checked, start, end, templates)
      if (reason && template) value = text.slice(start, template.end)
    }
    if (reason) findings.push({ line: lineOf(text, match.index), property: 'string', value, reason })
  }
  for (const match of numericStyles) {
    if (checked.slice(match.index, match.index + match[0].length) !== match[0]) continue
    findings.push({ line: lineOf(text, match.index), property: match[1], value: match[0], reason: 'numeric inline style' })
  }
  for (const match of zIndexes) {
    if (checked.slice(match.index, match.index + match[0].length) !== match[0]) continue
    findings.push({ line: lineOf(text, match.index), property: 'zIndex', value: match[0], reason: 'literal z-index' })
  }
  return findings
}

const checkJsString = value => {
  if (HEX.test(value)) return 'hex color'
  if (COLOR_FN.test(value)) return 'color function'
  if (/(^|[\s:(,])-?(?:\d*\.)?\d+(px|rem|em|pt)\b/i.test(value)) return 'literal length'
  if (/z-index\s*:\s*-?\d/i.test(value)) return 'literal z-index'
  return null
}

export const scanSource = (source, file) => (/\.css$/i.test(file) ? scanCss(source) : scanJs(source))
