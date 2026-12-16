import { useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Button, Modal, Search, Select, Confirm, Status } from '@/components/common/Shared'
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
  const next = stages[stages.indexOf(order?.status) + 1]
  function progress(status) {
    guarded(() => {
      state.progress(order.id, status)
      confirm(false)
      toast.success('Order updated')
    })
  }
  return (
    <div className="stack">
      <FilterTable
        rows={rows}
        search="Order or customer"
        filters={[
          ['status', 'Order status', [...stages, 'Cancelled']],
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
          ['Total', (o) => money(o.total)],
          ['Payment', (o) => <Status>{o.payment}</Status>],
          statusColumn,
          ['Action', (o) => <Tool onClick={() => set({ view: o.id })}>View</Tool>],
        ]}
      />
      <Modal title="Order details" open={order} onClose={() => set({})} wide>
        {order && (
          <div className="stack">
            <Receipt order={order} />
            <div className="flex flex-wrap gap-2 print:hidden">
              {!closed && (
                <>
                  <Button onClick={() => progress(next)}>
                    {next === stages[1] ? 'Confirm order' : 'Mark as ' + next}
                  </Button>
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
        Allocated items will be restored to their original batches. Update the simulated refund
        separately in Payments.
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
              state.save('transactions', {
                id: view.id,
                order: view.order,
                status: e.target.payment.value,
              })
              set({})
              toast.success('Payment status updated')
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
              {view.method} · Simulated
            </p>
            <label>
              Payment status
              <Select name="payment" defaultValue={view.status} options={paymentStates} />
            </label>
            <Button>Save payment status</Button>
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
