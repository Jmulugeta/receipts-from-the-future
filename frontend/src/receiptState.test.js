import test from 'node:test'
import assert from 'node:assert/strict'
import { formatWorkHours, receiptForSignature, shareableReceiptFields } from './receiptState.js'

test('an old receipt is hidden as soon as any input signature changes', () => {
  const oldReceipt = { item: 'Textbook', price: 40 }
  assert.equal(receiptForSignature(oldReceipt, 'old inputs', 'new inputs'), null)
  assert.equal(receiptForSignature(oldReceipt, 'same inputs', 'same inputs'), oldReceipt)
})

test('work hours display to one decimal place', () => {
  assert.equal(formatWorkHours(200 / 17), '11.8')
  assert.equal(formatWorkHours(0.004), '<0.1')
})

test('share image receives only the approved receipt fields', () => {
  const fields = shareableReceiptFields({
    item: 'Textbook', price: 200, workHours: 11.764706, weeksDelayed: 8,
    hourlyPay: 17, currentBalance: 500, billsBeforePayday: 300,
    remainingAfterBillsAndPurchase: 0, savingsGoal: 1000, status: 'TIGHT',
  })
  assert.deepEqual(fields, { item: 'Textbook', price: 200, workHours: 11.764706, weeksDelayed: 8 })
})
