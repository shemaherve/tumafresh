const currency = new Intl.NumberFormat('en-US')
const dates = new Intl.DateTimeFormat('en-GB', { year: 'numeric', month: 'short', day: 'numeric' })
export const money = (n) => currency.format(Number(n)) + ' RWF'
export const dateText = (value) => dates.format(new Date(value))
export function day(offset = 0) {
  return new Date(Date.now() + offset * 86400000 + 7200000).toISOString().slice(0, 10)
}
export function id(prefix) {
  // getRandomValues also works on an HTTP development server on a local network.
  const bytes = crypto.getRandomValues(new Uint8Array(4))
  return (
    prefix +
    '-' +
    Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  )
}
export const image = (name) => '/images/' + name + '.webp'
export const matches = (query, ...values) =>
  values.join(' ').toLowerCase().includes(query.trim().toLowerCase())
export function downloadCsv(name, columns, rows) {
  const escape = (value) => {
    const text = String(value ?? '')
    return '"' + (/^[=+@\-\t\r]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"'
  }
  const csv = [columns, ...rows].map((r) => r.map(escape).join(',')).join('\r\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
  link.download = name + '.csv'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
export function formatAddress({ address, village, cell, sector, district, province }) {
  return [address, village, cell, sector, district, province].filter(Boolean).join(', ')
}

