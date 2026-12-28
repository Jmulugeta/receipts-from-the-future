export function receiptForSignature(receipt, receiptSignature, currentSignature) {
  return receipt && receiptSignature === currentSignature ? receipt : null
}

export function formatWorkHours(hours) {
  const value = Number(hours)
  return value < 0.05 ? '<0.1' : value.toFixed(1)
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
