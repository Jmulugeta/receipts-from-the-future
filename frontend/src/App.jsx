import { useEffect, useMemo, useRef, useState } from 'react'
import { formatWorkHours, receiptForSignature, shareableReceiptFields } from './receiptState.js'

const money = (amount) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
const initial = { item: '', price: '', hourlyPay: '17', currentBalance: '', billsBeforePayday: '', savingsGoal: '', weeklySavings: '' }

// API transport stays separate from the view and from the backend's calculation service.
async function getReceipt(values) {
  const body = { item: values.item.trim(), price: values.price, hourlyPay: values.hourlyPay || '17' }
  for (const key of ['currentBalance', 'billsBeforePayday', 'savingsGoal', 'weeklySavings']) {
    if (values[key] !== '') body[key] = values[key]
  }
  let response
  try {
    response = await fetch('/api/receipt', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    })
  } catch {
    throw new Error("Can't reach the receipt printer. Check your connection and try again.")
  }
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Could not calculate this receipt. Check the amounts and try again.')
  return result
}

function Field({ id, label, value, onChange, hint, required = false, prefix, type = 'number', min = '0', step = '0.01' }) {
  return <label className="field" htmlFor={id}>
    <span>{label}{required && <span className="required"> (required)</span>}</span>
    <span className="input-wrap">{prefix && <span aria-hidden="true" className="prefix">{prefix}</span>}
      <input id={id} name={id} type={type} inputMode={type === 'number' ? 'decimal' : 'text'} min={type === 'number' ? min : undefined} step={type === 'number' ? step : undefined} maxLength={type === 'text' ? 80 : undefined} value={value} onChange={(event) => onChange(event.target.value)} required={required} aria-describedby={hint ? `${id}-hint` : undefined} />
    </span>
    {hint && <small id={`${id}-hint`}>{hint}</small>}
  </label>
}

function PrintLine({ index, children }) {
  return <div className="print-line" style={{ '--line-index': index }}>
    <div className="print-line-content">{children}</div>
  </div>
}

function playPrinterTick(context) {
  if (!context || context.state === 'closed') return
  const length = Math.floor(context.sampleRate * 0.045)
  const buffer = context.createBuffer(1, length, context.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let index = 0; index < length; index += 1) samples[index] = (Math.random() * 2 - 1) * (1 - index / length)
  const source = context.createBufferSource()
  const filter = context.createBiquadFilter()
  const gain = context.createGain()
  filter.type = 'bandpass'
  filter.frequency.value = 1150
  filter.Q.value = 0.7
  gain.gain.setValueAtTime(0.022, context.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.045)
  source.buffer = buffer
  source.connect(filter)
  filter.connect(gain)
  gain.connect(context.destination)
  source.start()
  source.stop(context.currentTime + 0.045)
}

function playStampThunk(context) {
  if (!context || context.state === 'closed') return
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.type = 'sine'
  oscillator.frequency.setValueAtTime(105, context.currentTime)
  oscillator.frequency.exponentialRampToValueAtTime(48, context.currentTime + 0.11)
  gain.gain.setValueAtTime(0.045, context.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.12)
  oscillator.connect(gain)
  gain.connect(context.destination)
  oscillator.start()
  oscillator.stop(context.currentTime + 0.12)
}

function wrapCanvasText(context, text, maxWidth) {
  const words = String(text).split(/\s+/u)
  const lines = []
  let line = ''
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word
    if (line && context.measureText(candidate).width > maxWidth) {
      lines.push(line)
      line = word
    } else {
      line = candidate
    }
  }
  if (line) lines.push(line)
  return lines
}

function createReceiptImage({ item, price, workHours, weeksDelayed }, siteUrl) {
  const width = 720
  const padding = 54
  const contentWidth = width - padding * 2
  const measureCanvas = document.createElement('canvas')
  const measure = measureCanvas.getContext('2d')
  if (!measure) throw new Error('Receipt image could not be created.')
  measure.font = '600 27px Georgia, serif'
  const itemLines = wrapCanvasText(measure, item, contentWidth)
  measure.font = '500 17px monospace'
  const siteLines = wrapCanvasText(measure, siteUrl, contentWidth)
  const hasDelay = weeksDelayed != null
  const height = 530 + Math.max(0, itemLines.length - 1) * 36 + (hasDelay ? 64 : 0) + Math.max(0, siteLines.length - 1) * 24

  const canvas = document.createElement('canvas')
  const scale = 2
  canvas.width = width * scale
  canvas.height = height * scale
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Receipt image could not be created.')
  context.scale(scale, scale)
  context.fillStyle = '#fffdf7'
  context.fillRect(0, 0, width, height)
  context.fillStyle = '#c25432'
  context.fillRect(padding, 37, 10, 10)
  context.fillStyle = '#27302b'
  context.font = '500 15px monospace'
  context.fillText('RECEIPT FROM THE FUTURE', padding + 22, 48)

  const divider = (y) => {
    context.save()
    context.strokeStyle = '#b8b4a7'
    context.lineWidth = 1
    context.setLineDash([5, 7])
    context.beginPath()
    context.moveTo(padding, y)
    context.lineTo(width - padding, y)
    context.stroke()
    context.restore()
  }
  const label = (text, y) => {
    context.fillStyle = '#59675e'
    context.font = '500 13px monospace'
    context.fillText(text, padding, y)
  }
  const value = (lines, y, font, color = '#1e513d', lineHeight = 36) => {
    context.fillStyle = color
    context.font = font
    lines.forEach((line, index) => context.fillText(line, padding, y + index * lineHeight, contentWidth))
  }

  divider(77)
  let y = 120
  label('ITEM', y)
  y += 41
  value(itemLines, y, '600 27px Georgia, serif', '#27302b', 36)
  y += itemLines.length * 36 + 24
  label('PRICE', y)
  y += 43
  value([new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(price))], y, '600 37px Georgia, serif')
  y += 76
  label('WORK TIME', y)
  y += 43
  value([`${formatWorkHours(workHours)} hours`], y, '600 34px Georgia, serif')
  y += 73
  if (hasDelay) {
    label('GOAL DELAY', y)
    y += 37
    value([`${weeksDelayed} ${Number(weeksDelayed) === 1 ? 'week' : 'weeks'}`], y, '600 27px Georgia, serif')
    y += 60
  }
  divider(y)
  y += 36
  context.fillStyle = '#1e513d'
  context.font = '500 17px monospace'
  siteLines.forEach((line, index) => context.fillText(line, padding, y + index * 24, contentWidth))

  const dataUrl = canvas.toDataURL('image/png')
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
  return new Blob([bytes], { type: 'image/png' })
}

function downloadReceiptImage(blob) {
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = 'receipts-from-the-future.png'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000)
}

export default function App() {
  const [values, setValues] = useState(initial)
  const [receipt, setReceipt] = useState(null)
  const [receiptSignature, setReceiptSignature] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [choice, setChoice] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [animationKey, setAnimationKey] = useState('')
  const [animationStartedAt, setAnimationStartedAt] = useState(0)
  const [sharing, setSharing] = useState(false)
  const [shareMessage, setShareMessage] = useState('')
  const [shareError, setShareError] = useState('')
  const audioContextRef = useRef(null)
  const canCalculate = values.item.trim() !== '' && values.price !== ''
  const signature = useMemo(() => JSON.stringify(values), [values])
  const currentReceipt = receiptForSignature(receipt, receiptSignature, signature)
  const printKey = currentReceipt ? JSON.stringify(currentReceipt) : ''
  const printerDates = useMemo(() => {
    const today = new Date()
    const future = new Date(today)
    future.setDate(future.getDate() + 30)
    const format = (date) => new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit' }).format(date)
    return { today: format(today), future: format(future) }
  }, [])
  const isPrinting = Boolean(currentReceipt && animationKey === printKey && !choice)
  const weeklySavingsIsZero = values.savingsGoal !== '' && values.weeklySavings !== '' && Number(values.weeklySavings) === 0

  function update(key, value) {
    setValues((previous) => ({ ...previous, [key]: value }))
    setChoice('')
    setError('')
    setLoading(true)
    setAnimationKey('')
    setShareMessage('')
    setShareError('')
  }

  useEffect(() => {
    if (!canCalculate) { setReceipt(null); setReceiptSignature(''); setLoading(false); return }
    let active = true
    setLoading(true)
    const timer = setTimeout(async () => {
      try {
        const result = await getReceipt(values)
        if (active) { setReceipt(result); setReceiptSignature(signature); setError('') }
      } catch (requestError) {
        if (active) { setReceipt(null); setReceiptSignature(''); setError(requestError.message) }
      } finally {
        if (active) setLoading(false)
      }
    }, 180)
    return () => { active = false; clearTimeout(timer) }
  // signature captures every ephemeral field; no values are persisted.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, canCalculate])

  useEffect(() => {
    if (!currentReceipt || !printKey) { setAnimationKey(''); setAnimationStartedAt(0); return }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setAnimationKey('')
      setAnimationStartedAt(0)
      return
    }
    setAnimationStartedAt(Date.now())
    setAnimationKey(printKey)
    const finishTimer = setTimeout(() => {
      setAnimationKey((current) => current === printKey ? '' : current)
    }, 2550)
    return () => clearTimeout(finishTimer)
  }, [printKey])

  function handleSubmit(event) {
    event.preventDefault()
    setSubmitted(true)
    if (!values.item.trim()) { setError('Add an item name to print your receipt.'); document.getElementById('item')?.focus(); return }
    if (values.price === '') { setError('Add a price to see the work hours.'); document.getElementById('price')?.focus(); return }
  }

  function togglePrinterSound(event) {
    const enabled = event.target.checked
    setSoundEnabled(enabled)
    if (!enabled || typeof window === 'undefined') return
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (!AudioContextClass) return
    if (!audioContextRef.current) audioContextRef.current = new AudioContextClass()
    audioContextRef.current.resume().catch(() => {})
  }

  function choose(action) {
    if (soundEnabled) playPrinterTick(audioContextRef.current)
    setChoice(action)
    setAnimationKey('')
  }

  async function shareReceipt() {
    if (!currentReceipt || sharing) return
    setSharing(true)
    setShareMessage('')
    setShareError('')
    try {
      const siteUrl = window.location.origin
      const image = createReceiptImage(shareableReceiptFields(currentReceipt), siteUrl)
      const file = new File([image], 'receipts-from-the-future.png', { type: 'image/png' })
      const canShareImage = typeof navigator.share === 'function' &&
        (typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] }))

      if (canShareImage) {
        try {
          await navigator.share({ title: 'My receipt from the future', text: 'Should I buy this?', url: siteUrl, files: [file] })
        } catch (shareFailure) {
          if (shareFailure?.name === 'AbortError') return
          downloadReceiptImage(image)
          setShareMessage('Your receipt image was downloaded.')
        }
      } else {
        downloadReceiptImage(image)
        setShareMessage('Your receipt image was downloaded.')
      }
    } catch {
      setShareError('Could not create the receipt image. Please try again.')
    } finally {
      setSharing(false)
    }
  }

  useEffect(() => {
    if (!currentReceipt || !isPrinting || choice || !soundEnabled || !audioContextRef.current) return
    const lineCount = currentReceipt.status ? 14 : 13
    const elapsed = Date.now() - animationStartedAt
    const timers = []
    for (let index = 0; index < lineCount; index += 1) {
      const soundAt = 470 + index * 86
      if (soundAt >= elapsed) timers.push(setTimeout(() => playPrinterTick(audioContextRef.current), soundAt - elapsed))
    }
    if (currentReceipt.status && 1900 >= elapsed) {
      timers.push(setTimeout(() => playStampThunk(audioContextRef.current), 1900 - elapsed))
    }
    return () => timers.forEach(clearTimeout)
  }, [animationKey, animationStartedAt, printKey, choice, soundEnabled])

  const statusClass = currentReceipt?.status?.toLowerCase()
  return <main className={`page-shell${isPrinting ? ' future-printing' : ''}${isPrinting && currentReceipt?.status ? ' future-stamp-impact' : ''}`}>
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
        <Field id="item" label="What do you want to buy?" type="text" value={values.item} onChange={(v) => update('item', v)} required />
        <Field id="price" label="Price" prefix="$" min="0.01" value={values.price} onChange={(v) => update('price', v)} required hint="Enter an amount greater than $0." />
        {submitted && !canCalculate && <p className="inline-error" role="alert">{error}</p>}

        <div className="section-heading optional-heading"><span className="step-number">02</span><div><h2>Your context</h2><p>Every extra detail unlocks another line.</p></div></div>
        <Field id="hourlyPay" label="Take-home pay per hour" prefix="$" min="0.01" value={values.hourlyPay} onChange={(v) => update('hourlyPay', v)} hint="Default is $17/hour. Change it to your take-home pay." />
        <div className="optional-grid">
          <Field id="currentBalance" label="Money you have now" prefix="$" value={values.currentBalance} onChange={(v) => update('currentBalance', v)} />
          <Field id="billsBeforePayday" label="Bills before payday" prefix="$" value={values.billsBeforePayday} onChange={(v) => update('billsBeforePayday', v)} />
        </div>
        <div className="optional-grid">
          <Field id="savingsGoal" label="Savings goal amount" prefix="$" value={values.savingsGoal} onChange={(v) => update('savingsGoal', v)} />
          <Field id="weeklySavings" label="Saved each week" prefix="$" value={values.weeklySavings} onChange={(v) => update('weeklySavings', v)} />
        </div>
      </form>

      <section className="receipt-column" aria-label="Your purchase receipt">
        <div className="printer-console" aria-hidden="true">
          <span className="printer-console-label">DESTINATION DATE · +30 DAYS</span>
          <span className="date-window"><span className="date-wheel">
            <span className="date-now">{printerDates.today}</span>
            <span className="date-future">{printerDates.future}</span>
          </span></span>
          <span className="printer-ready-light" />
        </div>
        <div className={`printer-slot${isPrinting ? ' printer-slot-open' : ''}`} aria-hidden="true"><span /></div>
        {isPrinting && <button type="button" className="skip-print" aria-label="Skip receipt animation" aria-controls="future-receipt" onClick={() => setAnimationKey('')}>Skip</button>}
        <div id="future-receipt" key={printKey || 'empty'} className={`receipt${isPrinting ? ' receipt-printing' : ''}${choice === 'buy' ? ' receipt-torn' : ''}${choice === 'walk' ? ' receipt-crumpled' : ''}`} aria-live="polite" aria-busy={loading || isPrinting}>
          <PrintLine index={0}><div className="receipt-top"><span className="receipt-star" aria-hidden="true">✳</span><p>THE FUTURE YOU<br />SUPPLY CO.</p><span className="receipt-star" aria-hidden="true">✳</span></div></PrintLine>
          <PrintLine index={1}><p className="receipt-date">A MOMENT BEFORE THE PURCHASE</p></PrintLine>
          {!canCalculate ? <PrintLine index={2}><div className="empty-receipt"><span aria-hidden="true">▤</span><p>Your receipt will appear here.</p><small>Start with an item and its price.</small></div></PrintLine> : !currentReceipt ? <PrintLine index={2}><div className="receipt-pending" role="status">{loading ? 'Calculating your receipt…' : 'Receipt not ready yet.'}{error && <p className="inline-error" role="alert">{error}</p>}</div></PrintLine> : <>
            <PrintLine index={2}><div className="dashes" aria-hidden="true">--------------------------------</div></PrintLine>
            <PrintLine index={3}><div className="receipt-item"><span>{currentReceipt.item}</span><strong>{money(Number(currentReceipt.price))}</strong></div></PrintLine>
            <PrintLine index={4}><div className="dashes" aria-hidden="true">--------------------------------</div></PrintLine>
            <PrintLine index={5}><><p className="receipt-label">WORK HOURS</p><p className="big-number">{formatWorkHours(currentReceipt.workHours)} <span>hours</span></p><p className="receipt-caption">at {money(Number(currentReceipt.hourlyPay))} take-home / hour</p></></PrintLine>
            <PrintLine index={6}><div className="dashes" aria-hidden="true">--------------------------------</div></PrintLine>
            <PrintLine index={7}><p className="receipt-row"><span>Money left after bills + purchase</span><strong>{currentReceipt.remainingAfterBillsAndPurchase != null ? money(Number(currentReceipt.remainingAfterBillsAndPurchase)) : <span className="locked">add to unlock</span>}</strong></p></PrintLine>
            <PrintLine index={8}><><p className="receipt-row"><span>Goal delay</span><strong>{currentReceipt.weeksDelayed != null ? `${currentReceipt.weeksDelayed} ${Number(currentReceipt.weeksDelayed) === 1 ? 'week' : 'weeks'}` : <span className="locked">{weeklySavingsIsZero ? 'weekly savings must be above $0' : 'add to unlock'}</span>}</strong></p><p className="receipt-caption">Add a savings goal and weekly savings to unlock.</p></></PrintLine>
            <PrintLine index={9}><div className="dashes" aria-hidden="true">--------------------------------</div></PrintLine>
            <PrintLine index={10}><p className="future-note">{currentReceipt.futureYouNote}</p></PrintLine>
            <PrintLine index={11}><div className="dashes" aria-hidden="true">--------------------------------</div></PrintLine>
            {currentReceipt.status && <PrintLine index={12}><p className={`stamp ${statusClass}`}>{currentReceipt.status}</p></PrintLine>}
          </>}
          {canCalculate && currentReceipt && <PrintLine index={currentReceipt.status ? 13 : 12}><p className="receipt-foot">NO JUDGMENT. JUST A LITTLE PERSPECTIVE.</p></PrintLine>}
        </div>
        {canCalculate && <div className="decision-area">
          <p className="decision-prompt">What feels right?</p>
          <div className="decision-buttons">
            <button type="button" className="buy-button" disabled={!currentReceipt} onClick={() => choose('buy')}>Buy it</button>
            <button type="button" className="walk-button" disabled={!currentReceipt} onClick={() => choose('walk')}>Walk away</button>
          </div>
          {choice && <p className="choice-message" role="status">{choice === 'buy' ? 'Receipt claimed. Hope it brings you joy.' : 'Receipt tucked away. Future You says, “Nice pause.”'}</p>}
          {currentReceipt && <button type="button" className="share-button" onClick={shareReceipt} disabled={sharing}>{sharing ? 'Preparing receipt…' : 'Share my receipt'}</button>}
          {shareMessage && <p className="share-feedback" role="status">{shareMessage}</p>}
          {shareError && <p className="inline-error share-error" role="alert">{shareError}</p>}
          <label className="sound-toggle"><input type="checkbox" checked={soundEnabled} onChange={togglePrinterSound} /> Printer sound <span>{soundEnabled ? 'on' : 'off'}</span></label>
        </div>}
      </section>
    </div>

    <footer><p>Your numbers stay in this visit only. Refreshing clears them.</p><p>Made for real life, not perfect budgets.</p></footer>
  </main>
}
