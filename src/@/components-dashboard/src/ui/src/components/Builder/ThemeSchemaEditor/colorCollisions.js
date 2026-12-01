const HEX = /^#([0-9a-f]{6})$/i

const normalize = (value) => {
  const match = typeof value === 'string' ? HEX.exec(value.trim()) : null
  return match ? `#${match[1].toUpperCase()}` : null
}

const channels = (hex) => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16))

const toHex = (values) => `#${values.map(value => value.toString(16).padStart(2, '0')).join('').toUpperCase()}`

const KEEP = ['background', 'surface', 'text', 'primary', 'secondary']

const rank = (members, group) => Math.min(...members.map(name => (KEEP.includes(name) ? KEEP.indexOf(name) : KEEP.length + group.indexOf(name))))

const nudge = (hex, step) => toHex(channels(hex).map(value => (value > 127 ? value - step : value + step)))

export const sameColorGroups = (names, lightOf, darkOf) => {
  const byColor = new Map()
  names.forEach(name => {
    const light = normalize(lightOf(name))
    if (!light) return
    byColor.set(light, [...(byColor.get(light) || []), name])
  })
  return [...byColor.values()].filter(group => {
    if (group.length < 2) return false
    const darks = new Set(group.map(name => normalize(darkOf(name)) || normalize(lightOf(name))))
    return darks.size > 1
  })
}

export const separatedColors = (groups, names, lightOf, darkOf) => {
  const taken = new Set(names.map(name => normalize(lightOf(name))).filter(Boolean))
  const changes = {}
  groups.forEach(group => {
    const base = normalize(lightOf(group[0]))
    const byDark = new Map()
    group.forEach(name => {
      const dark = normalize(darkOf(name)) || base
      byDark.set(dark, [...(byDark.get(dark) || []), name])
    })
    let step = 0
    ;[...byDark.values()].sort((a, b) => rank(a, group) - rank(b, group)).slice(1).forEach(members => {
      let next
      do {
        step += 2
        next = nudge(base, step)
      } while (taken.has(next) && step < 120)
      taken.add(next)
      members.forEach(name => { changes[name] = next })
    })
  })
  return changes
}

export const ownColorsIn = (trees, colorOf) => {
  const found = new Set()
  const walk = (value) => {
    if (typeof value === 'string') {
      const color = normalize(colorOf(value))
      if (color) found.add(color)
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(walk)
    }
  }
  trees.forEach(walk)
  return found
}

export const groupsAt = (groups, colors, lightOf) => groups.filter(group => colors.has(normalize(lightOf(group[0]))))
