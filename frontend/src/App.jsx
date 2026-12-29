import { useEffect, useMemo, useRef, useState } from 'react'
import { formatProjectedDate, formatWorkHours, receiptForSignature, shareableReceiptFields, tradeOffLabel } from './receiptState.js'
import AuthPanel from './AuthPanel.jsx'

const money = (amount) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount)
const initial = { item: '', price: '', hourlyPay: '17', workHoursPerDay: '8', currentBalance: '', billsBeforePayday: '', savingsGoal: '', currentSavings: '', weeklySavings: '' }
const starterEquivalents = [
  { id: 'equivalent-boba', name: 'Boba purchases', price: '' },
  { id: 'equivalent-groceries', name: 'Grocery trips', price: '' },
  { id: 'equivalent-gas', name: 'Gas fill-ups', price: '' },
  { id: 'equivalent-movies', name: 'Movie nights', price: '' },
  { id: 'equivalent-meals', name: 'Restaurant meals', price: '' },
]

// API transport stays separate from the view and from the backend's calculation service.
async function getReceipt(values) {
  const body = { item: values.item.trim(), price: values.price, hourlyPay: values.hourlyPay || '17' }
  for (const key of ['workHoursPerDay', 'currentBalance', 'billsBeforePayday', 'savingsGoal', 'currentSavings', 'weeklySavings']) {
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

async function getTradeOffs(purchasePrice, comparisons) {
  let response
  try {
    response = await fetch('/api/receipt/tradeoffs', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ purchasePrice, comparisons }),
    })
  } catch {
    throw new Error("Can't reach the trade-off machine. Check your connection and try again.")
  }
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || 'Could not compare those prices. Check the amounts and try again.')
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
  const [showBothFutures, setShowBothFutures] = useState(false)
  const [comparisons, setComparisons] = useState(starterEquivalents)
  const [comparisonResults, setComparisonResults] = useState(null)
  const [comparisonResultSignature, setComparisonResultSignature] = useState('')
  const [comparisonLoading, setComparisonLoading] = useState(false)
  const [comparisonError, setComparisonError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(false)
  const [animationKey, setAnimationKey] = useState('')
  const [animationStartedAt, setAnimationStartedAt] = useState(0)
  const [printSequence, setPrintSequence] = useState(0)
  const [sharing, setSharing] = useState(false)
  const [shareMessage, setShareMessage] = useState('')
  const [shareError, setShareError] = useState('')
  const audioContextRef = useRef(null)
  const comparisonIdRef = useRef(starterEquivalents.length)
  const latestValuesRef = useRef(initial)
  const generationIdRef = useRef(0)
  const replayTimerRef = useRef(null)
  const canCalculate = values.item.trim() !== '' && values.price !== ''
  const signature = useMemo(() => JSON.stringify(values), [values])
  const currentReceipt = receiptForSignature(receipt, receiptSignature, signature)
  const printKey = currentReceipt ? `${JSON.stringify(currentReceipt)}:${printSequence}` : ''
  const comparisonSignature = JSON.stringify({ input: signature, price: currentReceipt?.price ?? null, comparisons })
  const currentComparisonResults = receiptForSignature(comparisonResults, comparisonResultSignature, comparisonSignature)
  const printerDates = useMemo(() => {
    const today = new Date()
    const future = new Date(today)
    future.setDate(future.getDate() + 30)
    const format = (date) => new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit' }).format(date)
    return { today: format(today), future: format(future) }
  }, [])
  const isPrinting = Boolean(currentReceipt && animationKey === printKey && !choice)
  function update(key, value) {
    generationIdRef.current += 1
    if (replayTimerRef.current) clearTimeout(replayTimerRef.current)
    setValues((previous) => {
      const next = { ...previous, [key]: value }
      latestValuesRef.current = next
      return next
    })
    setChoice('')
    setShowBothFutures(false)
    setError('')
    setLoading(false)
    setAnimationKey('')
    setSubmitted(false)
    setShareMessage('')
    setShareError('')
    setComparisonError('')
    setReceipt(null)
    setReceiptSignature('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitted(true)
    if (!values.item.trim()) { setError('Add an item name to print your receipt.'); document.getElementById('item')?.focus(); return }
    if (values.price === '') { setError('Add a price to see the work hours.'); document.getElementById('price')?.focus(); return }
    if (!Number.isFinite(Number(values.price)) || Number(values.price) <= 0) {
      setError('Price must be greater than $0.')
      document.getElementById('price')?.focus()
      return
    }
    const requestId = ++generationIdRef.current
    const requestValues = { ...values }
    const requestSignature = JSON.stringify(requestValues)
    setLoading(true)
    setReceipt(null)
    setReceiptSignature('')
    setAnimationKey('')
    setError('')
    setChoice('')
    setShareMessage('')
    setShareError('')
    try {
      const result = await getReceipt(requestValues)
      if (requestId === generationIdRef.current && requestSignature === JSON.stringify(latestValuesRef.current)) {
        setReceipt(result)
        setReceiptSignature(requestSignature)
        setPrintSequence((sequence) => sequence + 1)
      }
    } catch (requestError) {
      if (requestId === generationIdRef.current) {
        setReceipt(null)
        setReceiptSignature('')
        setError(requestError.message)
      }
    } finally {
      if (requestId === generationIdRef.current) setLoading(false)
    }
  }

  useEffect(() => {
    if (!currentReceipt || comparisons.length === 0) {
      setComparisonResults(null)
      setComparisonResultSignature('')
      setComparisonLoading(false)
      setComparisonError('')
      return
    }
    const readyComparisons = comparisons.filter((comparison) =>
      comparison.name.trim() !== '' && comparison.price !== '' && Number(comparison.price) > 0,
    )
    if (readyComparisons.length === 0) {
      setComparisonResults([])
      setComparisonResultSignature(comparisonSignature)
      setComparisonLoading(false)
      setComparisonError('')
      return
    }

    let active = true
    setComparisonLoading(true)
    const timer = setTimeout(async () => {
      try {
        const result = await getTradeOffs(currentReceipt.price, readyComparisons.map(({ id, name, price }) => ({
          id, name: name.trim(), price,
        })))
        if (active) {
          setComparisonResults(result)
          setComparisonResultSignature(comparisonSignature)
          setComparisonError('')
        }
      } catch (requestError) {
        if (active) {
          setComparisonResults(null)
          setComparisonResultSignature('')
          setComparisonError(requestError.message)
        }
      } finally {
        if (active) setComparisonLoading(false)
      }
    }, 180)
    return () => { active = false; clearTimeout(timer) }
  // comparisonSignature includes the current receipt inputs and every comparison row.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [comparisonSignature])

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

  function replayPrint() {
    if (!currentReceipt) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setAnimationKey('')
      return
    }
    if (replayTimerRef.current) clearTimeout(replayTimerRef.current)
    const key = printKey
    setChoice('')
    setAnimationStartedAt(Date.now())
    setAnimationKey('')
    window.requestAnimationFrame(() => setAnimationKey(key))
    replayTimerRef.current = setTimeout(() => {
      setAnimationKey((current) => current === key ? '' : current)
      replayTimerRef.current = null
    }, 2550)
  }

  function addComparison() {
    if (comparisons.length >= 8) return
    comparisonIdRef.current += 1
    const id = `comparison-${comparisonIdRef.current}`
    setComparisons((previous) => [...previous, { id, name: '', price: '' }])
    setComparisonError('')
    setComparisonLoading(true)
  }

  function updateComparison(id, patch) {
    setComparisons((previous) => previous.map((comparison) =>
      comparison.id === id ? { ...comparison, ...patch } : comparison,
    ))
    setComparisonError('')
    setComparisonLoading(true)
  }

  function removeComparison(id) {
    setComparisons((previous) => previous.filter((comparison) => comparison.id !== id))
    setComparisonError('')
    setComparisonLoading(true)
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
    const lineCount = 10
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
  const workHoursValue = Number(currentReceipt?.workHours || 0)
  const timeBars = currentReceipt ? Array.from({ length: Math.min(24, Math.max(1, Math.ceil(workHoursValue))) }, (_, index) =>
    Math.max(0, Math.min(1, workHoursValue - index)),
  ) : []
  const goalDateAnchor = new Date()
  return <main className={`page-shell${isPrinting ? ' future-printing' : ''}${isPrinting && currentReceipt?.status ? ' future-stamp-impact' : ''}`}>
    <header className="masthead">
      <a className="wordmark" href="#top" aria-label="Receipts From the Future home">R<span>F</span>F <i aria-hidden="true">◆</i></a>
      <span className="privacy-note"><span aria-hidden="true">●</span> No purchase details saved</span>
      <AuthPanel />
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

        <button className="print-submit" type="submit" disabled={loading}>{loading ? 'Generating…' : 'Generate receipt'} <span aria-hidden="true">↘</span></button>
        <details className="optional-details">
          <summary><span className="step-number">02</span><span><strong>Unlock the full receipt</strong><small>Pay, bills, balance, and a savings goal</small></span><span className="disclosure-mark" aria-hidden="true">+</span></summary>
          <div className="optional-content">
            <Field id="hourlyPay" label="Take-home pay per hour" prefix="$" min="0.01" value={values.hourlyPay} onChange={(v) => update('hourlyPay', v)} hint="Default is $17/hour. Change it to your take-home pay." />
            <Field id="workHoursPerDay" label="Hours in a workday" value={values.workHoursPerDay} onChange={(v) => update('workHoursPerDay', v)} min="0.01" hint="Default is 8 hours. Change it to match your workday." />
            <div className="optional-grid">
              <Field id="currentBalance" label="Money you have now" prefix="$" value={values.currentBalance} onChange={(v) => update('currentBalance', v)} />
              <Field id="billsBeforePayday" label="Bills before payday" prefix="$" value={values.billsBeforePayday} onChange={(v) => update('billsBeforePayday', v)} />
            </div>
            <div className="optional-grid">
              <Field id="savingsGoal" label="Savings goal amount" prefix="$" value={values.savingsGoal} onChange={(v) => update('savingsGoal', v)} />
              <Field id="currentSavings" label="Already saved toward it" prefix="$" value={values.currentSavings} onChange={(v) => update('currentSavings', v)} />
            </div>
            <div className="optional-grid">
              <Field id="weeklySavings" label="Saved each week" prefix="$" value={values.weeklySavings} onChange={(v) => update('weeklySavings', v)} />
            </div>
          </div>
        </details>
      </form>

      <section className="receipt-column" aria-label="Your purchase receipt">
        <div className="printer-hardware">
          <div className="printer-console" aria-hidden="true">
            <span className="printer-console-label">DESTINATION DATE Â· +30 DAYS</span>
            <span className="date-window"><span className="date-wheel">
              <span className="date-now">{printerDates.today}</span>
              <span className="date-future">{printerDates.future}</span>
            </span></span>
            <span className="printer-ready-light" />
          </div>
          <div className={`printer-slot${isPrinting || loading ? ' printer-slot-open' : ''}`} aria-hidden="true"><span /></div>
          {loading && <p className="printer-status" role="status"><span aria-hidden="true" />Generating your future receipt…</p>}
          <div className="printer-controls">
            {isPrinting && <button type="button" className="skip-print" aria-label="Skip receipt animation" aria-controls="future-receipt" onClick={() => setAnimationKey('')}>Skip print</button>}
            {currentReceipt && !isPrinting && <button type="button" className="replay-print" onClick={replayPrint}>Replay print</button>}
            <label className="sound-toggle"><input type="checkbox" checked={soundEnabled} onChange={togglePrinterSound} /> Printer sound <span>{soundEnabled ? 'on' : 'off'}</span></label>
          </div>
        </div>
        <div id="future-receipt" key={printKey || 'empty'} className={`receipt${isPrinting ? ' receipt-printing' : ''}${choice === 'buy' ? ' receipt-torn' : ''}${choice === 'walk' ? ' receipt-crumpled' : ''}`} aria-live="polite" aria-busy={loading || isPrinting}>
          <PrintLine index={0}><div className="receipt-top"><span className="receipt-star" aria-hidden="true">◆</span><p>RECEIPT FROM<br />+30 DAYS</p><span className="receipt-star" aria-hidden="true">◆</span></div></PrintLine>
          <PrintLine index={1}><p className="receipt-date">THE COST BREAKDOWN MACHINE <span>·</span> No. 003017</p></PrintLine>
          {!currentReceipt ? <PrintLine index={2}><div className="receipt-pending" role="status">{error ? <span className="inline-error" role="alert">{error}</span> : canCalculate ? 'Ready when you are. Generate a receipt to begin.' : 'Add an item and price to begin.'}</div></PrintLine> : <>
            <PrintLine index={2}><div className="receipt-item"><span>{currentReceipt.item}</span><strong>{money(Number(currentReceipt.price))}</strong></div></PrintLine>
            <PrintLine index={3}><section className="receipt-section time-section" aria-labelledby="time-cost-heading">
              <p className="section-eyebrow">01 / TIME COST</p>
              <h2 id="time-cost-heading" className="big-number">{formatWorkHours(currentReceipt.workHours)} <span>work hours</span></h2>
              <p className="receipt-caption">Using {money(Number(currentReceipt.hourlyPay))} take-home pay per hour.</p>
              <p className="time-workdays"><strong>{Number(currentReceipt.workDays).toFixed(1)}</strong> standard workdays <span>(at {Number(currentReceipt.workHoursPerDay)} hours per day)</span></p>
              <div className="time-visual" role="img" aria-label={`${formatWorkHours(currentReceipt.workHours)} work hours, shown as hourly blocks`}>
                {timeBars.map((filled, index) => <span className="time-tick" key={index}><i style={{ width: `${filled * 100}%` }} /></span>)}
              </div>
              {workHoursValue > timeBars.length && <small className="time-visual-note">First {timeBars.length} hours shown.</small>}
            </section></PrintLine>
            <PrintLine index={4}><section className="receipt-section equivalents-section" aria-labelledby="equivalents-heading">
              <p className="section-eyebrow">02 / EVERYDAY EQUIVALENTS</p>
              <h2 id="equivalents-heading">What Else Could This Money Be?</h2>
              <p className="receipt-caption">Alternative uses of this money, not actual savings or guaranteed outcomes. Set costs that fit your life.</p>
              {comparisons.map((comparison, index) => {
                const result = currentComparisonResults?.find((entry) => entry.id === comparison.id)
                const invalidPrice = comparison.price !== '' && (!Number.isFinite(Number(comparison.price)) || Number(comparison.price) <= 0)
                const needsName = comparison.price !== '' && !comparison.name.trim()
                return <div className="equivalent-row" key={comparison.id}>
                  <div className="equivalent-heading">
                    <label htmlFor={`${comparison.id}-name`}>Expense {index + 1}</label>
                    {index >= starterEquivalents.length && <button type="button" className="remove-comparison" aria-label={`Remove ${comparison.name || `expense ${index + 1}`}`} onClick={() => removeComparison(comparison.id)}>Remove</button>}
                  </div>
                  <div className="equivalent-inputs">
                    <input id={`${comparison.id}-name`} type="text" maxLength={24} value={comparison.name} aria-label={`Expense ${index + 1} name`} onChange={(event) => updateComparison(comparison.id, { name: event.target.value })} />
                    <label className="comparison-field" htmlFor={`${comparison.id}-price`}>Typical cost
                      <span className="comparison-price"><span aria-hidden="true">$</span><input id={`${comparison.id}-price`} type="number" inputMode="decimal" min="0.01" step="0.01" value={comparison.price} onChange={(event) => updateComparison(comparison.id, { price: event.target.value })} /></span>
                    </label>
                  </div>
                  {needsName && <p className="comparison-hint" role="status">Add an expense name.</p>}
                  {invalidPrice && <p className="inline-error" role="alert">Enter a cost greater than zero.</p>}
                  {result ? <p className="comparison-result" role="status"><strong>{money(Number(currentReceipt.price))} = {tradeOffLabel(Number(result.count), result.name)}</strong></p> : <p className="comparison-hint">Add a typical cost to see the equivalent.</p>}
                </div>
              })}
              {comparisonLoading && <p className="comparison-progress" role="status">Counting your equivalents…</p>}
              {comparisonError && <p className="inline-error" role="alert">{comparisonError}</p>}
              {comparisons.length < 8 && <button type="button" className="add-comparison" onClick={addComparison}>Add your own expense</button>}
            </section></PrintLine>
            <PrintLine index={5}><section className="receipt-section goal-section" aria-labelledby="goal-heading">
              <p className="section-eyebrow">03 / SAVINGS GOAL DISPLACEMENT</p>
              <h2 id="goal-heading">Your goal, with this purchase in the picture</h2>
              {currentReceipt.savingsGoal == null ? <div className="goal-empty">
                <p>No savings goal yet. A goal can make the trade-off easier to picture.</p>
                <button type="button" onClick={() => { const details = document.querySelector('.optional-details'); if (details) details.open = true; document.getElementById('savingsGoal')?.focus() }}>Add a goal to this receipt</button>
              </div> : <>
                <p className="receipt-row"><span>Target</span><strong>{money(Number(currentReceipt.savingsGoal))}</strong></p>
                <p className="receipt-row"><span>Already saved</span><strong>{currentReceipt.currentSavings != null ? money(Number(currentReceipt.currentSavings)) : <span className="locked">add to unlock</span>}</strong></p>
                <p className="receipt-row"><span>Still needed, no purchase</span><strong>{currentReceipt.remainingToGoal != null ? money(Number(currentReceipt.remainingToGoal)) : <span className="locked">add current savings</span>}</strong></p>
                <p className="receipt-row"><span>Still needed, with purchase</span><strong>{currentReceipt.remainingToGoalAfterPurchase != null ? money(Number(currentReceipt.remainingToGoalAfterPurchase)) : <span className="locked">add current savings</span>}</strong></p>
                {currentReceipt.goalDaysWithoutPurchase != null && currentReceipt.goalDaysWithPurchase != null ? <>
                  <p className="goal-date-row"><span>Projected without purchase</span><strong>{formatProjectedDate(Number(currentReceipt.goalDaysWithoutPurchase), goalDateAnchor)}</strong></p>
                  <p className="goal-date-row"><span>Projected with purchase</span><strong>{formatProjectedDate(Number(currentReceipt.goalDaysWithPurchase), goalDateAnchor)}</strong></p>
                  <p className="goal-delay-note">This purchase adds {currentReceipt.goalDelayDays} days. Assumes the purchase comes from goal savings and weekly contributions are spread evenly across seven days.</p>
                </> : <p className="goal-missing">{currentReceipt.currentSavings == null ? 'Add how much you have already saved to project completion dates.' : 'Add weekly savings above zero to project completion dates.'}</p>}
              </>}
            </section></PrintLine>
            <PrintLine index={6}><>
              <p className="receipt-row"><span>Money left after bills + purchase</span><strong>{currentReceipt.remainingAfterBillsAndPurchase != null ? money(Number(currentReceipt.remainingAfterBillsAndPurchase)) : <span className="locked">add to unlock</span>}</strong></p>
              {currentReceipt.status && <p className={`stamp ${statusClass}`}>{currentReceipt.status}</p>}
            </></PrintLine>
            <PrintLine index={7}><p className="future-note">{currentReceipt.futureYouNote}</p></PrintLine>
            <PrintLine index={8}><section className="receipt-decision" aria-labelledby="decision-heading">
              <p className="section-eyebrow">04 / YOUR CALL</p>
              <h2 id="decision-heading">Is it still worth it?</h2>
              <p>No score, no judgment. This one is yours to decide.</p>
            </section></PrintLine>
            <PrintLine index={9}><p className="receipt-foot">NO JUDGMENT. JUST A LITTLE PERSPECTIVE.</p></PrintLine>
          </>}
        </div>
        {currentReceipt && <div className="decision-area">
          {choice ? <div className="decision-confirmation">
            <p className="choice-message" role="status">{choice === 'buy' ? 'You chose to buy it. Hope it brings you joy.' : 'You chose to walk away. Nice pause.'}</p>
            <button type="button" className="revisit-decision" onClick={() => setChoice('')}>Revisit your decision</button>
          </div> : <div className="decision-buttons">
            <button type="button" className="buy-button" disabled={isPrinting} onClick={() => choose('buy')}>Buy it</button>
            <button type="button" className="walk-button" disabled={isPrinting} onClick={() => choose('walk')}>Walk away</button>
          </div>}
          <button type="button" className="share-button" onClick={shareReceipt} disabled={sharing || isPrinting}>{sharing ? 'Preparing receipt…' : 'Share my receipt'}</button>
          {shareMessage && <p className="share-feedback" role="status">{shareMessage}</p>}
          {shareError && <p className="inline-error share-error" role="alert">{shareError}</p>}
        </div>}
        {currentReceipt && !isPrinting && <>
          <div className="feature-control">
            <button type="button" className="futures-button" aria-expanded={showBothFutures} onClick={() => setShowBothFutures((visible) => !visible)}>
              {showBothFutures ? 'Hide both futures' : 'Show both futures'}
            </button>
          </div>
          {showBothFutures && <section className="future-pair" aria-label="Two possible futures">
            <article className="future-card future-bought">
              <p className="future-card-kicker">FUTURE A</p>
              <h2>You bought it</h2>
              <p className="future-item">{currentReceipt.item} · {money(Number(currentReceipt.price))}</p>
              {currentReceipt.remainingAfterBillsAndPurchase != null && <p className="future-detail"><span>Money left after bills + purchase</span><strong>{money(Number(currentReceipt.remainingAfterBillsAndPurchase))}</strong></p>}
              {currentReceipt.weeksDelayed != null && <p className="future-detail"><span>Goal delay</span><strong>{currentReceipt.weeksDelayed} {Number(currentReceipt.weeksDelayed) === 1 ? 'week' : 'weeks'}</strong></p>}
            </article>
            <article className="future-card future-walked">
              <p className="future-card-kicker">FUTURE B</p>
              <h2>You walked away</h2>
              <p className="future-item">{currentReceipt.item} · not purchased</p>
              {currentReceipt.remainingIfWalkedAway != null && <p className="future-detail"><span>Money left after bills</span><strong>{money(Number(currentReceipt.remainingIfWalkedAway))}</strong></p>}
            </article>
          </section>}
        </>}      </section>
    </div>

    <footer><p>Your numbers stay in this visit only. Refreshing clears them.</p><p>Made for real life, not perfect budgets.</p></footer>
  </main>
}
