/** CSV building and file downloads. */

export function csvCell(value) {
  let s = value === null || value === undefined ? '' : String(value)
  // Spreadsheets run text that starts with these as a formula; a leading quote keeps it text.
  if (typeof value !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const toCsv = (header, rows) => [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n')

export function downloadBlob(content, type, filename) {
  // The BOM makes Excel read ₹ and dashes as UTF-8.
  const blob = new Blob(type === 'text/csv' ? ['\ufeff', content] : [content], { type: `${type};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
