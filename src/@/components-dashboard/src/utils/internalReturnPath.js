// A `return` query param is user-controlled: only an in-app path may be followed (avoids an open redirect). Also for /stores/add.
const isInternal = (path) =>
  typeof path === 'string' &&
  path.startsWith('/') &&
  !path.startsWith('//') &&
  !path.startsWith('/\\') &&
  !/[\s\p{Cc}]/u.test(path) // control chars and whitespace: browsers strip them, so `/\t/evil.com` would become `//evil.com`

export const safeInternalReturnPath = (value) => {
  if (!isInternal(value)) return null
  let decoded
  try { decoded = decodeURIComponent(value) } catch { return null }
  return isInternal(decoded) ? value : null
}
