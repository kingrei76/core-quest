// Formatting for money and dates on the household screens.

export const money = (n) => {
  if (n == null || !Number.isFinite(n)) return '—'
  return `${n < 0 ? '−' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`
}
/** Short money for tight spots: $950, $7.5k, $44k. */
export const compact = (n) => {
  if (n == null || !Number.isFinite(n)) return '—'
  const a = Math.abs(n)
  const body = a < 1000 ? `${Math.round(a)}` : a < 10000 ? `${(Math.round(a / 100) / 10).toFixed(1).replace(/\.0$/, '')}k` : `${Math.round(a / 1000)}k`
  return `${n < 0 ? '−' : ''}$${body}`
}
export const cents = (n) => {
  if (n == null || !Number.isFinite(n)) return '—'
  return `${n < 0 ? '−' : ''}$${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const dt = (iso) => new Date(`${iso}T00:00:00Z`)
const utc = { timeZone: 'UTC' }
export const shortDate = (iso) => dt(iso).toLocaleDateString('en-US', { ...utc, month: 'short', day: 'numeric' })
export const dayDate = (iso) => dt(iso).toLocaleDateString('en-US', { ...utc, weekday: 'short', month: 'short', day: 'numeric' })
export const monthName = (key) => dt(`${key}-01`).toLocaleDateString('en-US', { ...utc, month: 'long' })
export const monthShort = (key) => dt(`${key}-01`).toLocaleDateString('en-US', { ...utc, month: 'short' })
export const monthYear = (key) => dt(`${key}-01`).toLocaleDateString('en-US', { ...utc, month: 'long', year: 'numeric' })
export const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`
}
