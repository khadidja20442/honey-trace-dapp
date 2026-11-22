const MAX_BATCH_ID = (1n << 256n) - 1n

export function normalizeBatchId(value) {
  const text = String(value ?? '').trim()
  if (text.length === 0 || text.length > 78 || !/^\d+$/.test(text)) return null
  const id = BigInt(text)
  return id > 0n && id <= MAX_BATCH_ID ? id.toString() : null
}
