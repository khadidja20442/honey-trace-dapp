import { CREATION_NOTE, UINT256_MAX } from '../config/domain.js'

export function kilogramsToGrams(value) {
  const text = String(value).trim()
  if (text.length > 82 || !/^\d+(\.\d{1,3})?$/.test(text)) throw new Error('Enter a positive quantity in kg with up to three decimal places.')
  const [whole, fraction = ''] = text.split('.')
  const grams = BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, '0'))
  if (grams <= 0n || grams > UINT256_MAX) throw new Error('The quantity is outside the supported range.')
  return grams.toString()
}

export function formatKilograms(value) {
  const grams = BigInt(value)
  const fraction = (grams % 1000n).toString().padStart(3, '0').replace(/0+$/, '')
  return `${grams / 1000n}${fraction ? `.${fraction}` : ''} kg`
}

export function dateToTimestamp(value) {
  const date = String(value)
  const milliseconds = Date.parse(`${date}T00:00:00Z`)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(milliseconds) || new Date(milliseconds).toISOString().slice(0, 10) !== date) throw new Error('Enter a valid harvest date.')
  return String(milliseconds / 1000)
}

export function formatDate(value, withTime = false) {
  const n = Number(value)
  if (!Number.isSafeInteger(n) || !Number.isFinite(new Date(n * 1000).getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) }).format(new Date(n * 1000)) + (withTime ? ' UTC' : '')
}

export function shortAddress(address) { return address ? `${address.slice(0, 6)}…${address.slice(-4)}` : 'Visitor' }
export function historyNote(note) { return note === CREATION_NOTE ? 'Batch created' : note || 'No note added.' }
