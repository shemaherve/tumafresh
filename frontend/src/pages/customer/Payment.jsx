import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import QRCode from 'qrcode'
import { toast } from 'sonner'
import { faCheck, faCopy, faPhone, faCloudArrowUp } from '@fortawesome/free-solid-svg-icons'
import { Button, Empty, Field, Icon, Input, Modal, More } from '@/components/common/Shared'
import { previewImage } from '@/components/common/ImageUpload'
import { paymentOptions } from '@/services/orderService'
import { useShop } from '@/stores/shop'
import { money } from '@/utils/format'

const badges = {
  'Airtel Money': { bg: 'bg-red-600 text-white', code: 'airtel' },
  'MTN Mobile Money': { bg: 'bg-amber-400 text-zinc-900', code: 'MTN' },
  'BK (Bank of Kigali)': { bg: 'bg-blue-800 text-white', code: 'BK' },
}

const phoneRegex = /^(?:\+?250|0)7\d{8}$/

function QrDialCode({ value, dialUri, label }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let active = true
    QRCode.toDataURL(value, { width: 240, margin: 4, color: { dark: '#17251b', light: '#ffffff' } })
      .then((url) => {
        if (active) setSrc(url)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [value])
  return (
    <div className="text-center grid justify-items-center gap-3 pt-4 border-t sm:border-t-0 sm:border-l sm:pt-0 sm:pl-4">
      <p className="text-[11px] font-semibold tracking-wider uppercase text-dim">{label}</p>
      <a
        href={dialUri}
        title="Scan or tap to dial merchant code"
        className="inline-block rounded-lg border bg-white p-3 shadow-xs hover:border-primary"
      >
        {src ? (
          <img src={src} alt={label} className="size-40 block" />
        ) : (
          <div className="size-40 bg-muted rounded animate-pulse" />
        )}
      </a>
      <a href={dialUri} className="more text-xs">
        <Icon icon={faPhone} /> Tap to dial on phone
      </a>
      <p className="text-xs max-w-xs">
        Scan with your phone camera to open the payment prompt or dial the merchant code
      </p>
    </div>
  )
}

export default function Payment() {
  const { ref: paramRef } = useParams()
  const [searchParams] = useSearchParams()
  const orderId = paramRef || searchParams.get('orderId') || ''
  const navigate = useNavigate()
  const state = useShop()
  const order = state.orders.find((o) => o.id === orderId)
  const tx = state.transactions.find((t) => t.order === orderId)
  const options = paymentOptions(state.settings)
  const [selected, setSelected] = useState(
    () => options.find((p) => p.id === order?.method)?.id || options[0].id,
  )
  const [copied, setCopied] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [phone, setPhone] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const [receipt, setReceipt] = useState('')
  const [receiptName, setReceiptName] = useState('')
  const [busy, setBusy] = useState(false)

  const [sending, setSending] = useState(false)
  if (!order || order.trackingOnly) {
    return (
      <div className="wrap page max-w-xl">
        <Empty title="Order not found">
          <More to="/shop">Return to shop</More>
        </Empty>
      </div>
    )
  }

  if (
    order.status !== 'Pending' ||
    tx?.status === 'Successful' ||
    (order.receiptImage && tx?.status !== 'Failed')
  ) {
    return (
      <div className="wrap page max-w-xl">
        <div className="panel stack text-center py-8">
          <h2>Payment already recorded</h2>
          <p>
            Order <b>{order.id}</b> is currently <b>{order.status}</b>.
          </p>
          <Button asChild className="mx-auto">
            <a href={'/track/' + encodeURIComponent(order.id)}>Track your order</a>
          </Button>
        </div>
      </div>
    )
  }

  function openConfirmModal() {
    setPhone(order.phone || '')
    setPhoneError('')
    setModalOpen(true)
  }

  async function copyCode(text) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(text)
      toast.success('Merchant code copied')
      setTimeout(() => setCopied(''), 2000)
    } catch {
      toast.info('Copy code: ' + text)
    }
  }

  async function handleFileChange(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      const dataUrl = await previewImage(file, 900)
      setReceipt(dataUrl)
      setReceiptName(file.name)
    } catch (err) {
      toast.error(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const cleanPhone = phone.trim()
    if (!phoneRegex.test(cleanPhone)) {
      setPhoneError('Use 07XXXXXXXX or +2507XXXXXXXX.')
      return toast.error('Please enter a valid Rwanda phone number.')
    }
    setPhoneError('')
    if (!receipt) {
      return toast.error('Please upload your payment screenshot or receipt.')
    }
    try {
      if (sending) return
      setSending(true)
      await state.submitPayment(order.id, { method: selected, phone: cleanPhone, receiptImage: receipt })
      setModalOpen(false)
      toast.success('Payment details sent. Your order is pending approval.')
      navigate('/track/' + encodeURIComponent(order.id), { replace: true })
    } catch (err) {
      toast.error(err.message)
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="wrap page max-w-3xl">
      <div className="between flex-wrap mb-6">
        <div>
          <h1>Complete payment</h1>
          <p className="text-sm mt-1">
            Order <b>{order.id}</b> · Total due <b>{money(order.total)}</b>
          </p>
        </div>
        <More to={'/track/' + order.id}>Order details</More>
      </div>

      <div className="stack">
        {!state.settings.configured && (
          <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            Sample merchant details. Use a sample receipt and avoid sending funds.
          </p>
        )}
        {options.map((option) => {
          const active = selected === option.id
          const badge = badges[option.id]
          return (
            <div
              key={option.id}
              className={
                'rounded-xl border bg-white transition-colors ' +
                (active ? 'border-primary ring-1 ring-primary/15' : 'border-border')
              }
            >
              <label className="flex items-center gap-3 p-4 cursor-pointer">
                <input
                  type="radio"
                  name="paymentOption"
                  value={option.id}
                  checked={active}
                  onChange={() => setSelected(option.id)}
                  className="size-4"
                />
                <span
                  className={
                    'inline-flex items-center justify-center rounded px-2 py-0.5 text-[11px] font-bold tracking-tight ' +
                    badge.bg
                  }
                >
                  {badge.code}
                </span>
                <span className="font-semibold text-foreground">{option.label}</span>
              </label>

              {active && (
                <div className="px-4 pb-5 pt-1">
                  <div className="rounded-lg border bg-muted/40 p-4 sm:p-5 grid gap-4 items-center sm:grid-cols-2">
                    <div className="grid gap-3 min-w-0">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-dim">
                        {option.instructionTitle}
                      </p>
                      <div className="flex items-center gap-2">
                        <Input
                          readOnly
                          aria-label={option.label + ' USSD code'}
                          value={option.ussd}
                          className="font-mono font-semibold bg-white"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label="Copy code"
                          onClick={() => copyCode(option.ussd)}
                        >
                          <Icon icon={copied === option.ussd ? faCheck : faCopy} />
                        </Button>
                      </div>
                      <div className="text-xs text-dim grid gap-1">
                        <span>
                          Name: <b className="text-foreground">{option.merchantName}</b>
                        </span>
                        {option.account && (
                          <span>
                            Account: <b className="text-foreground font-mono">{option.account}</b>
                          </span>
                        )}
                      </div>
                    </div>
                    <QrDialCode
                      value={option.dialUri}
                      dialUri={option.dialUri}
                      label={option.scanLabel}
                    />
                  </div>
                </div>
              )}
            </div>
          )
        })}

        <div className="flex justify-end pt-2">
          <Button
            type="button"
            onClick={openConfirmModal}
            className="h-12 px-8 font-bold tracking-wide w-full sm:w-auto"
          >
            PAY {money(order.total).toUpperCase()}
          </Button>
        </div>
      </div>

      <Modal title="Confirm payment" open={modalOpen} onClose={() => setModalOpen(false)}>
        <form onSubmit={handleSubmit} className="stack">
          <div className="rounded-lg border border-primary/25 bg-accent/70 p-4 stack">
            <p className="text-xs font-bold uppercase tracking-wider text-primary">
              Customer & payment details
            </p>
            <Field label="Full name">
              <Input readOnly value={order.name} className="bg-white/80 font-medium text-foreground" />
            </Field>
            <Field label="Amount paid">
              <Input
                readOnly
                value={money(order.total)}
                className="bg-white/80 font-bold text-primary"
              />
            </Field>
            <Field label="Email">
              <Input readOnly value={order.email} className="bg-white/80 font-medium text-foreground" />
            </Field>
          </div>

          <Field label="Phone number used to pay" error={phoneError}>
            <Input
              type="tel"
              required
              placeholder="07XXXXXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </Field>

          <div className="grid gap-1.5 text-sm font-medium">
            <label htmlFor="receipt-upload">
              {busy ? 'Preparing screenshot…' : 'Screenshot / receipt upload'}
            </label>
            <label
              htmlFor="receipt-upload"
              className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-primary/40 bg-muted/50 px-4 py-4 cursor-pointer hover:bg-accent/50 text-sm text-dim"
            >
              <Icon icon={faCloudArrowUp} className="text-primary" />
              <span className="break-words min-w-0">
                {receiptName || 'Choose screenshot or receipt image (JPG, PNG, WebP)'}
              </span>
            </label>
            <input
              id="receipt-upload"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={busy}
              onChange={handleFileChange}
              className="sr-only"
            />
            {receipt && (
              <div className="mt-2 flex items-start gap-3">
                <img
                  src={receipt}
                  alt="Uploaded payment receipt"
                  className="h-28 w-auto rounded border object-contain bg-muted"
                />
                <button
                  type="button"
                  className="text-xs text-red-700 hover:underline"
                  onClick={() => {
                    setReceipt('')
                    setReceiptName('')
                  }}
                >
                  Remove
                </button>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || sending}>
              {sending ? 'Sending…' : 'Send'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
