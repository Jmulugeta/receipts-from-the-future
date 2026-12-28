import { useEffect, useMemo, useState } from 'react'

const money = (amount) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
const initial = { item: '', price: '', hourlyPay: '17', currentBalance: '', billsBeforePayday: '', savingsGoal: '', weeklySavings: '' }

// API transport stays separate from the view and from the backend's calculation service.
async function getReceipt(values) {
  const body = { item: values.item.trim(), price: values.price, hourlyPay: values.hourlyPay || '17' }
  for (const key of ['currentBalance', 'billsBeforePayday', 'savingsGoal', 'weeklySavings']) {
    if (values[key] !== '') body[key] = values[key]
  }
  const response = await fetch('/api/receipt', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Could not calculate this receipt. Check the amounts and try again.')
  return result
}

function Field({ id, label, value, onChange, hint, required = false, prefix }) {
  return <label className="field" htmlFor={id}>
    <span>{label}{required && <span className="required"> · required</span>}</span>
    <span className="input-wrap">{prefix && <span aria-hidden="true" className="prefix">{prefix}</span>}
      <input id={id} name={id} type="number" inputMode="decimal" min="0" step="0.01" value={value} onChange={(event) => onChange(event.target.value)} required={required} aria-describedby={hint ? `${id}-hint` : undefined} />
    </span>
    {hint && <small id={`${id}-hint`}>{hint}</small>}
  </label>
}

export default function App() {
  const [values, setValues] = useState(initial)
  const [receipt, setReceipt] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [choice, setChoice] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const canCalculate = values.item.trim() !== '' && values.price !== ''
  const signature = useMemo(() => JSON.stringify(values), [values])

  function update(key, value) {
    setValues((previous) => ({ ...previous, [key]: value }))
    setChoice('')
    setError('')
  }

  useEffect(() => {
    if (!canCalculate) { setReceipt(null); setLoading(false); return }
    let active = true
    setLoading(true)
    const timer = setTimeout(async () => {
      try {
        const result = await getReceipt(values)
        if (active) { setReceipt(result); setError('') }
      } catch (requestError) {
        if (active) { setReceipt(null); setError(requestError.message) }
      } finally {
        if (active) setLoading(false)
      }
    }, 180)
    return () => { active = false; clearTimeout(timer) }
  // signature captures every ephemeral field; no values are persisted.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, canCalculate])

  function handleSubmit(event) {
    event.preventDefault()
    setSubmitted(true)
    if (!values.item.trim()) { setError('Add an item name to print your receipt.'); document.getElementById('item')?.focus(); return }
    if (values.price === '') { setError('Add a price to see the work hours.'); document.getElementById('price')?.focus(); return }
  }

  const statusClass = receipt?.status?.toLowerCase()
  return <main className="page-shell">
    <header className="masthead">
      <a className="wordmark" href="#top" aria-label="Receipts From the Future home">R<span>F</span>F <i aria-hidden="true">✳</i></a>
      <span className="privacy-note"><span aria-hidden="true">●</span> No sign-up · nothing saved</span>
    </header>

    <section className="intro" id="top">
      <p className="eyebrow">A tiny check-in before checkout</p>
      <h1>What does it<br className="mobile-break" /> <em>really</em> cost?</h1>
      <p className="subhead">Turn a price into time, then decide what feels right for you.</p>
    </section>

    <div className="workspace">
      <form className="details" onSubmit={handleSubmit} noValidate>
        <div className="section-heading"><span className="step-number">01</span><h2>The thing</h2></div>
        <Field id="item" label="What are you thinking about?" value={values.item} onChange={(v) => update('item', v)} required />
        <Field id="price" label="Price" prefix="$" value={values.price} onChange={(v) => update('price', v)} required hint="Enter the price before any optional extras." />
        {submitted && !canCalculate && <p className="inline-error" role="alert">{error}</p>}

        <div className="section-heading optional-heading"><span className="step-number">02</span><div><h2>Your context</h2><p>Every extra detail unlocks another line.</p></div></div>
        <Field id="hourlyPay" label="Take-home pay per hour" prefix="$" value={values.hourlyPay} onChange={(v) => update('hourlyPay', v)} hint="Default is $17/hour. Change it to your take-home pay." />
        <div className="optional-grid">
          <Field id="currentBalance" label="Current balance" prefix="$" value={values.currentBalance} onChange={(v) => update('currentBalance', v)} />
          <Field id="billsBeforePayday" label="Bills before payday" prefix="$" value={values.billsBeforePayday} onChange={(v) => update('billsBeforePayday', v)} />
        </div>
        <div className="optional-grid">
          <Field id="savingsGoal" label="Savings goal" prefix="$" value={values.savingsGoal} onChange={(v) => update('savingsGoal', v)} />
          <Field id="weeklySavings" label="Saved each week" prefix="$" value={values.weeklySavings} onChange={(v) => update('weeklySavings', v)} />
        </div>
      </form>

      <section className="receipt-column" aria-label="Your purchase receipt">
        <div className="receipt" aria-live="polite" aria-busy={loading}>
          <div className="receipt-top"><span className="receipt-star" aria-hidden="true">✳</span><p>THE FUTURE YOU<br />SUPPLY CO.</p><span className="receipt-star" aria-hidden="true">✳</span></div>
          <p className="receipt-date">A MOMENT BEFORE THE PURCHASE</p>
          <div className="dashes" aria-hidden="true">--------------------------------</div>
          {!canCalculate ? <div className="empty-receipt"><span aria-hidden="true">▤</span><p>Your receipt will appear here.</p><small>Start with an item and its price.</small></div> : <>
            <div className="receipt-item"><span>{receipt?.item || values.item}</span><strong>{receipt ? money(Number(receipt.price)) : '…'}</strong></div>
            <div className="dashes" aria-hidden="true">--------------------------------</div>
            <p className="receipt-label">TIME TO EARN IT</p>
            <p className="big-number">{receipt ? `${Number(receipt.workHours).toFixed(2)}` : '…'} <span>hours</span></p>
            <p className="receipt-caption">at {receipt ? money(Number(receipt.hourlyPay)) : money(Number(values.hourlyPay || 17))} take-home / hour</p>
            <div className="dashes" aria-hidden="true">--------------------------------</div>
            <p className="receipt-row"><span>After bills + this</span><strong>{receipt?.remainingAfterBillsAndPurchase != null ? money(Number(receipt.remainingAfterBillsAndPurchase)) : <span className="locked">add to unlock</span>}</strong></p>
            {receipt?.status && <p className={`stamp ${statusClass}`}>{receipt.status}</p>}
            <p className="receipt-row"><span>Goal delay</span><strong>{receipt?.weeksDelayed != null ? `${receipt.weeksDelayed} ${Number(receipt.weeksDelayed) === 1 ? 'week' : 'weeks'}` : <span className="locked">add to unlock</span>}</strong></p>
            <p className="receipt-caption">Requires a savings goal and weekly savings amount.</p>
            <div className="dashes" aria-hidden="true">--------------------------------</div>
            <p className="future-note">{receipt?.futureYouNote || 'Your Future You note is printing…'}</p>
            {error && <p className="inline-error" role="alert">{error}</p>}
          </>}
          <div className="dashes" aria-hidden="true">--------------------------------</div>
          <p className="receipt-foot">NO JUDGMENT. JUST A LITTLE PERSPECTIVE.</p>
        </div>
        {canCalculate && <div className="decision-area">
          <p className="decision-prompt">What feels right?</p>
          <div className="decision-buttons">
            <button type="button" className="buy-button" onClick={() => setChoice('buy')}>Buy it</button>
            <button type="button" className="walk-button" onClick={() => setChoice('walk')}>Walk away</button>
          </div>
          {choice && <p className="choice-message" role="status">{choice === 'buy' ? 'Receipt claimed. Hope it brings you joy.' : 'Receipt tucked away. Future You says, “Nice pause.”'}</p>}
          <p className="sound-note">Printer sound: off by default</p>
        </div>}
      </section>
    </div>

    <footer><p>Your numbers stay in this visit only. Refreshing clears them.</p><p>Made for real life, not perfect budgets.</p></footer>
  </main>
}
