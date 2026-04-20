function download(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function exportCSV(items) {
  const header = ['Title', 'URL', 'Summary', 'Topic', 'Saved At', 'Snapshot']
  const escape = v => `"${String(v ?? '').replace(/"/g, '""')}"`
  const rows = items.map(i => [
    escape(i.title),
    escape(i.url),
    escape(i.summary),
    escape(i.topic),
    escape(i.savedAt),
    escape(i.snapshot),
  ].join(','))

  const csv = [header.join(','), ...rows].join('\n')
  download('tab-debt-killer-vault.csv', csv, 'text/csv')
}

export function exportMarkdown(items) {
  const lines = ['# Tab Debt Killer — Vault Export', '']
  for (const item of items) {
    lines.push(`## [${item.title}](${item.url})`)
    if (item.summary) lines.push(`> ${item.summary}`)
    lines.push(`- **Topic:** ${item.topic}`)
    lines.push(`- **Saved:** ${item.savedAt}`)
    if (item.snapshot) {
      lines.push('')
      lines.push('<details><summary>Page snapshot</summary>')
      lines.push('')
      lines.push(item.snapshot)
      lines.push('</details>')
    }
    lines.push('')
  }
  download('tab-debt-killer-vault.md', lines.join('\n'), 'text/markdown')
}
