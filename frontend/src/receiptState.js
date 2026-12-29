export function receiptForSignature(receipt, receiptSignature, currentSignature) {
  return receipt && receiptSignature === currentSignature ? receipt : null
}

export function formatWorkHours(hours) {
  const value = Number(hours)
  return value < 0.05 ? '<0.1' : value.toFixed(1)
}

export function formatProjectedDate(days, from = new Date()) {
  if (days == null || !Number.isInteger(Number(days)) || Number(days) < 0) return null
  const date = new Date(from)
  if (Number.isNaN(date.getTime())) return null
  date.setHours(12, 0, 0, 0)
  date.setDate(date.getDate() + Number(days))
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}

export function shareableReceiptFields(receipt) {
  return {
    item: receipt.item,
    price: receipt.price,
    workHours: receipt.workHours,
    weeksDelayed: receipt.weeksDelayed,
  }
}

export function tradeOffLabel(count, name) {
  if (count === 0) return 'Not even 1'
  const quantityName = count === 1 || /s$/iu.test(name.trim()) ? name.trim() : `${name.trim()}s`
  return `${count} ${quantityName}`
}
