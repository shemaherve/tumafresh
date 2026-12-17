import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { faMotorcycle } from '@fortawesome/free-solid-svg-icons'
import { Button, Field, Icon, Input, Modal, Status } from '@/components/common/Shared'
import { FilterTable, Stat, Tool, guarded, statusColumn } from '@/components/admin/Shared'
import { stages } from '@/services/orderService'
import { useShop } from '@/stores/shop'
import { formatAddress } from '@/utils/format'

const dispatchable = [
  'Order confirmed',
  'Packing',
  'Ready for dispatch',
  'Out for delivery',
  'Not delivered',
]

export default function Delivery() {
  const state = useShop()
  const [params, set] = useSearchParams()
  const rows = state.orders.filter((o) => o.delivery === 'Delivery')
  const order = rows.find((o) => o.id === params.get('view'))

  const readyCount = rows.filter((o) =>
    ['Order confirmed', 'Packing', 'Ready for dispatch'].includes(o.status),
  ).length
  const outCount = rows.filter((o) => o.status === 'Out for delivery').length
  const deliveredCount = rows.filter((o) => o.status === 'Delivered').length
  const notDeliveredCount = rows.filter((o) => o.status === 'Not delivered').length

  function saveMoto(e) {
    e.preventDefault()
    const motoNumber = new FormData(e.target).get('motoNumber')
    const riderPhone = e.currentTarget.elements.riderPhone.value.trim()
    guarded(async () => {
      await state.assignMoto(order.id, motoNumber, riderPhone)
      set({})
      toast.success('Moto number assigned and order marked out for delivery')
    })
  }

  return (
    <div className="stack">
      <div className="stats">
        <Stat title="Ready for moto" value={readyCount} />
        <Stat title="Out for delivery" value={outCount} />
        <Stat title="Delivered" value={deliveredCount} />
        <Stat title="Not delivered" value={notDeliveredCount} />
      </div>

      <FilterTable
        rows={rows}
        search="Order, customer or moto #"
        filters={[['status', 'Delivery status', [...stages, 'Not delivered', 'Cancelled']]]}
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
          ['Phone', 'phone'],
          ['Address', (o) => formatAddress(o)],
          [
            'Moto number',
            (o) =>
              o.motoNumber ? (
                <span className="inline-flex items-center gap-1.5 rounded bg-accent px-2 py-0.5 font-mono text-xs font-semibold text-primary">
                  <Icon icon={faMotorcycle} /> {o.motoNumber}
                </span>
              ) : (
                <span className="text-dim">Unassigned</span>
              ),
          ],
          statusColumn,
          [
            'Action',
            (o) => (
              <Tool onClick={() => set({ view: o.id })}>
                {dispatchable.includes(o.status)
                  ? o.motoNumber
                    ? 'Update moto #'
                    : 'Place moto #'
                  : 'View'}
              </Tool>
            ),
          ],
        ]}
      />

      <Modal title="Delivery assignment" open={order} onClose={() => set({})}>
        {order && (
          <div className="stack">
            <div className="between flex-wrap">
              <h3>{order.id}</h3>
              <Status>{order.status}</Status>
            </div>
            <p className="text-sm">
              <b>{order.name}</b> · {order.phone}
              <br />
              {formatAddress(order)}
              <br />
              Preferred time: {order.time}
              {order.instructions ? ' · ' + order.instructions : ''}
            </p>

            {order.status === 'Pending' ? (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 stack text-sm">
                <p className="text-amber-950">
                  This order is still <b>Pending</b>. Approve and confirm the order first before
                  assigning a moto number.
                </p>
                <Button asChild variant="outline" size="sm" className="self-start">
                  <Link to={'/admin/orders?view=' + order.id}>Open in Orders</Link>
                </Button>
              </div>
            ) : dispatchable.includes(order.status) ? (
              <form key={order.id} onSubmit={saveMoto} className="stack">
                <Field label="Moto number">
                  <Input
                    name="motoNumber"
                    required
                    placeholder="e.g. RA 452 B"
                    defaultValue={order.motoNumber || ''}
                    className="font-mono uppercase"
                  />
                </Field>
                <Field
                  label="Rider phone (optional)"
                  type="tel"
                  name="riderPhone"
                  defaultValue={order.riderPhone || ''}
                  placeholder="07XXXXXXXX"
                />
                <Button>{order.motoNumber ? 'Update moto & dispatch' : 'Assign moto & dispatch'}</Button>
              </form>
            ) : (
              <div className="rounded-lg border bg-muted/50 p-3 text-sm">
                Moto number: <b className="font-mono">{order.motoNumber || 'None'}</b>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
