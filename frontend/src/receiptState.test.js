import test from 'node:test'
import assert from 'node:assert/strict'
import { formatProjectedDate, formatWorkHours, receiptForSignature, shareableReceiptFields, tradeOffLabel } from './receiptState.js'

test('an old receipt is hidden as soon as any input signature changes', () => {
  const oldReceipt = { item: 'Textbook', price: 40 }
  assert.equal(receiptForSignature(oldReceipt, 'old inputs', 'new inputs'), null)
  assert.equal(receiptForSignature(oldReceipt, 'same inputs', 'same inputs'), oldReceipt)
})

test('trade-off counts are hidden until they match the current receipt inputs', () => {
  const oldCounts = [{ id: 'comparison-1', count: 28 }]
  assert.equal(receiptForSignature(oldCounts, 'old purchase', 'new purchase'), null)
  assert.equal(receiptForSignature(oldCounts, 'same purchase', 'same purchase'), oldCounts)
})

test('work hours display to one decimal place', () => {
  assert.equal(formatWorkHours(200 / 17), '11.8')
  assert.equal(formatWorkHours(0.004), '<0.1')
})

test('projected goal dates use the backend day offset and stay missing without one', () => {
  assert.equal(formatProjectedDate(0, new Date(2026, 0, 31)), 'Jan 31, 2026')
  assert.equal(formatProjectedDate(1, new Date(2026, 0, 31)), 'Feb 1, 2026')
  assert.equal(formatProjectedDate(null), null)
  assert.equal(formatProjectedDate(-1), null)
})

test('share image receives only the approved receipt fields', () => {
  const fields = shareableReceiptFields({
    item: 'Textbook', price: 200, workHours: 11.764706, weeksDelayed: 8,
    hourlyPay: 17, currentBalance: 500, billsBeforePayday: 300,
    remainingAfterBillsAndPurchase: 0, savingsGoal: 1000, status: 'TIGHT',
  })
  assert.deepEqual(fields, { item: 'Textbook', price: 200, workHours: 11.764706, weeksDelayed: 8 })
})

test('trade-off labels read naturally for zero, one, and many', () => {
  assert.equal(tradeOffLabel(28, 'boba run'), '28 boba runs')
  assert.equal(tradeOffLabel(1, 'movie ticket'), '1 movie ticket')
  assert.equal(tradeOffLabel(0, 'burrito bowl'), 'Not even 1')
})
