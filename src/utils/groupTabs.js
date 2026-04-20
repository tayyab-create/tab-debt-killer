/**
 * Groups an array of tab objects by their `topic` field.
 * Returns an object keyed by topic, with tabs sorted largest-group-first.
 * Tabs without a topic go into 'Miscellaneous'.
 *
 * @param {Array} tabs
 * @returns {Object} e.g. { Development: [...], Work: [...], Miscellaneous: [...] }
 */
export function groupByTopic(tabs) {
  const raw = {}

  for (const tab of tabs) {
    const key = tab.topic || 'Miscellaneous'
    if (!raw[key]) raw[key] = []
    raw[key].push(tab)
  }

  // Sort groups: largest first, Miscellaneous always last
  const sorted = Object.entries(raw).sort(([aKey, aVal], [bKey, bVal]) => {
    if (aKey === 'Miscellaneous') return 1
    if (bKey === 'Miscellaneous') return -1
    return bVal.length - aVal.length
  })

  return Object.fromEntries(sorted)
}
