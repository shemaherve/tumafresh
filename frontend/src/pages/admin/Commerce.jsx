import { useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { toast } from 'sonner'
import { faCircleCheck } from '@fortawesome/free-solid-svg-icons'
import { Button, Modal, Search, Select, Confirm, Status, Icon } from '@/components/common/Shared'
import { FilterTable, Table, Dates, Tool, Stat, statusColumn, guarded } from '@/components/admin/Shared'
import { useShop } from '@/stores/shop'
import { stages, methods, transactionsFor, paymentStates } from '@/services/orderService'
import { dateText, downloadCsv, money, matches } from '@/utils/format'
import { Receipt } from '@/pages/customer/Tracking'
export function Orders() {
  const state = useShop(),
    [params, set] = useSearchParams(),
    [cancel, confirm] = useState(false)
  const rows = state.orders.map((o) => ({
    ...o,
    payment: state.transactions.find((t) => t.order === o.id)?.status,
  }))
  const order = rows.find((o) => o.id === params.get('view'))
  const closed = ['Cancelled', 'Delivered'].includes(order?.status)
  const transaction = state.transactions.find((t) => t.order === order?.id)
  const next =
    order?.status === 'Order confirmed'
      ? 'Packing'
      : order?.status === 'Packing'
        ? 'Ready for dispatch'
        : order?.delivery === 'Pickup' && order?.status === 'Ready for dispatch'
          ? 'Delivered'
          : null
  function progress(status) {
    guarded(async () => {
      await state.progress(order.id, status)
      confirm(false)
      toast.success('Order updated')
    })
  }
  function approve() {
    guarded(async () => {
      await state.approveOrder(order.id)
      toast.success('Payment approved and order confirmed')
    })
  }
  return (
    <div className="stack">
      <FilterTable
        rows={rows}
        search="Order or customer"
        filters={[
          ['status', 'Order status', [...stages, 'Not delivered', 'Cancelled']],
          ['payment', 'Payment status', paymentStates],
          ['delivery', 'Delivery method', ['Pickup', 'Delivery']],
        ]}
        columns={[
          [
            'Order',
            (o) => (
              <button className="more" onClick={() => set({ view: o.id })}>
                {o.id}
              </button>
            ),
          ],
          ['Customer', 'name'],
          ['Date', (o) => dateText(o.date)],
          ['Method', 'delivery'],
          [
            'Moto #',
            (o) =>
              o.motoNumber ? <span className="font-mono font-semibold">{o.motoNumber}</span> : '—',
          ],
          ['Total', (o) => money(o.total)],
          ['Payment', (o) => <Status>{o.payment}</Status>],
          statusColumn,
          ['Action', (o) => <Tool onClick={() => set({ view: o.id })}>View</Tool>],
        ]}
      />
      <Modal title="Order details" open={order} onClose={() => set({})} wide>
        {order && (
          <div className="stack">
            {order.status === 'Order confirmed' && (
              <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-3 flex items-center justify-between flex-wrap gap-2 text-emerald-950">
                <span className="flex items-center gap-2 font-semibold text-sm">
                  <Icon icon={faCircleCheck} className="text-emerald-700" />
                  Order confirmed
                </span>
                {order.delivery === 'Delivery' && (
                  <Link className="more text-xs" to={'/admin/delivery?view=' + order.id}>
                    Go to Delivery to place moto #
                  </Link>
                )}
              </div>
            )}
            <Receipt order={order} />
            <div className="flex flex-wrap gap-2 print:hidden">
              {!closed && (
                <>
                  {order.status === stages[0] ? (
                    transaction?.submittedAt && transaction.status === 'Pending' ? (
                      <Button onClick={approve}>Approve &amp; Confirm order</Button>
                    ) : (
                      <p className="py-2 text-sm">Awaiting payment receipt</p>
                    )
                  ) : (
                    next && (
                      <Button onClick={() => progress(next)}>
                        {next === 'Delivered' ? 'Mark as collected' : 'Mark as ' + next}
                      </Button>
                    )
                  )}
                  {order.delivery === 'Delivery' && order.status !== stages[0] && (
                    <Button asChild variant="outline">
                      <Link to={'/admin/delivery?view=' + order.id}>
                        {order.motoNumber ? 'Update moto #' : 'Place moto #'}
                      </Link>
                    </Button>
                  )}
                  <Button variant="destructive" onClick={() => confirm(true)}>
                    Cancel order
                  </Button>
                </>
              )}
              <Button variant="outline" onClick={() => window.print()}>
                Print receipt
              </Button>
              <Button asChild variant="secondary">
                <Link
                  to={
                    '/admin/transactions?view=' + state.transactions.find((t) => t.order === order.id).id
                  }
                >
                  Payment details
                </Link>
              </Button>
            </div>
          </div>
        )}
      </Modal>
      <Confirm
        title={cancel ? 'Cancel order ' + order?.id + '?' : ''}
        onClose={() => confirm(false)}
        onConfirm={() => progress('Cancelled')}
      >
        Allocated items will be restored to their original batches. Record any refund separately in
        Payments.
      </Confirm>
    </div>
  )
}
function useDates() {
  const [from, setFrom] = useState(''),
    [to, setTo] = useState('')
  return {
    controls: <Dates {...{ from, to, setFrom, setTo }} />,
    inRange: (row) => (!from || row.date >= from) && (!to || row.date <= to),
  }
}
export function Transactions({ module }) {
  const state = useShop(),
    [params, set] = useSearchParams()
  const [q, search] = useState(''),
    [method, filter] = useState(''),
    [status, choose] = useState('')
  const { inRange, controls } = useDates()
  const rows = transactionsFor(state)
  const filtered = rows.filter(
    (t) =>
      matches(q, t.id, t.order, t.name) &&
      (!method || t.method === method) &&
      (!status || t.status === status) &&
      inRange(t),
  )
  const view = rows.find((t) => t.id === params.get('view'))
  const payments = module === 'payments'
  const columns = [
    [
      'Reference',
      (t) => (
        <button className="more" onClick={() => set({ view: t.id })}>
          {t.id}
        </button>
      ),
    ],
    ['Order', 'order'],
    ['Customer', 'name'],
    ['Method', 'method'],
    ['Amount', (t) => money(t.total)],
    ['Date', (t) => dateText(t.date)],
    statusColumn,
    [
      'Action',
      (t) => <Tool onClick={() => set({ view: t.id })}>{payments ? 'Update' : 'Details'}</Tool>,
    ],
  ]
  return (
    <div className="stack">
      {payments && (
        <div className="stats">
          {paymentStates.map((s) => (
            <Stat key={s} title={s} value={rows.filter((t) => t.status === s).length} />
          ))}
        </div>
      )}
      <div className="admin-filters">
        <Search placeholder="Reference or customer" value={q} onChange={(e) => search(e.target.value)} />
        <Select
          aria-label="Payment method"
          options={methods}
          value={method}
          placeholder="All methods"
          onChange={(e) => filter(e.target.value)}
        />
        <Select
          aria-label="Payment status"
          value={status}
          options={paymentStates}
          placeholder="All statuses"
          onChange={(e) => choose(e.target.value)}
        />
        {controls}
        <Button
          variant="outline"
          onClick={() =>
            downloadCsv(
              'transactions',
              ['Reference', 'Order', 'Customer', 'Method', 'Amount (RWF)', 'Date', 'Status'],
              filtered.map((t) => [t.id, t.order, t.name, t.method, t.total, t.date, t.status]),
            )
          }
        >
          Export CSV
        </Button>
      </div>
      <Table key={q + method + status} columns={columns} rows={filtered} />
      <Modal title="Transaction details" open={view} onClose={() => set({})}>
        {view && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              const status = e.nativeEvent.submitter.value
              guarded(async () => {
                await state.setPayment(view.order, status)
                set({})
                toast.success('Payment status updated')
              })
            }}
          >
            <h3>
              {view.id} · {money(view.total)}
            </h3>
            <Link className="more" to={'/admin/orders?view=' + view.order}>
              Order {view.order}
            </Link>
            <p>
              {view.name} · {dateText(view.date)}
              <br />
              {view.method}
              {view.payerPhone ? ' · Paid from ' + view.payerPhone : ''}
            </p>
            {view.receiptImage && (
              <div className="grid gap-1.5">
                <a className="more text-sm" href={view.receiptImage} target="_blank" rel="noreferrer">
                  View full payment receipt
                </a>
                <img
                  src={view.receiptImage}
                  alt={'Payment receipt for ' + view.order}
                  className="max-h-56 w-auto rounded border object-contain bg-muted"
                />
              </div>
            )}
            {view.status === 'Pending' && view.submittedAt && view.orderStatus === 'Pending' && (
              <Button
                type="button"
                onClick={() => {
                  guarded(async () => {
                    await state.approveOrder(view.order)
                    set({})
                    toast.success('Payment approved and order confirmed')
                  })
                }}
              >
                Approve payment &amp; Confirm order
              </Button>
            )}
            {view.status === 'Successful' && view.orderStatus === 'Cancelled' && (
              <Button variant="outline" type="submit" name="payment" value="Refunded">
                Record refund
              </Button>
            )}
            {view.status === 'Pending' && view.submittedAt && (
              <Button variant="outline" type="submit" name="payment" value="Failed">
                Request new receipt
              </Button>
            )}
            {!view.submittedAt && <p>Awaiting payment receipt</p>}
          </form>
        )}
      </Modal>
    </div>
  )
}
export function Reports() {
  const state = useShop(),
    { controls, inRange } = useDates()
  const paid = transactionsFor(state).filter((t) => t.status === 'Successful' && inRange(t))
  const rows = state.categories.map((c) => {
    const items = paid.flatMap((t) => t.items).filter((p) => p.category === c.id)
    return {
      ...c,
      qty: items.reduce((n, p) => n + p.qty, 0),
      amount: items.reduce((n, p) => n + p.qty * p.price, 0),
    }
  })
  const sum = (key) => paid.reduce((n, t) => n + t[key], 0)
  return (
    <div className="stack">
      <div className="admin-filters">
        {controls}
        <Button
          onClick={() =>
            downloadCsv(
              'sales',
              ['Category', 'Units', 'Product sales (RWF)'],
              rows.map((c) => [c.name, c.qty, c.amount]),
            )
          }
        >
          Export CSV
        </Button>
      </div>
      <div className="stats">
        {[
          ['Product sales', sum('subtotal')],
          ['Discounts', sum('discount')],
          ['Delivery fees', sum('fee')],
          ['Revenue', sum('total')],
        ].map(([label, n]) => (
          <Stat key={label} title={label} value={money(n)} />
        ))}
      </div>
      <p>Successful payments only. Product sales are shown before discounts and delivery fees.</p>
      <Table
        rows={rows}
        columns={[
          ['Category', 'name'],
          ['Units sold', 'qty'],
          ['Product sales', (r) => money(r.amount)],
        ]}
      />
    </div>
  )
}
