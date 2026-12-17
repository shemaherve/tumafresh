import { Link, useParams, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { faCheck, faCircleCheck, faCircleXmark, faMotorcycle } from '@fortawesome/free-solid-svg-icons'
import { useShop } from '@/stores/shop'
import { stages } from '@/services/orderService'
import { Button, Input, More, Empty, Status, Icon } from '@/components/common/Shared'
import { Summary } from '@/components/customer/Summary'
import { dateText, formatAddress } from '@/utils/format'
export function Receipt({ order: o }) {
  const payment = useShop((s) => s.transactions.find((t) => t.order === o.id))
  const receiptImage = payment?.receiptImage || o.receiptImage
  const payerPhone = payment?.payerPhone || o.paymentPhone
  return (
    <div className="panel stack receipt">
      <div className="between flex-wrap">
        <h3>{o.id}</h3>
        <Status>{o.status}</Status>
      </div>
      <p>
        {dateText(o.date)} · {o.name} · {o.phone}
        <br />
        {o.email}
      </p>
      <p>
        <b>
          {o.delivery} · {o.time}
        </b>
        <br />
        {formatAddress(o)}
        <br />
        {o.instructions}
      </p>
      {o.motoNumber && (
        <div className="rounded-lg border border-primary/25 bg-accent/60 px-3 py-2 flex items-center gap-2 text-sm">
          <Icon icon={faMotorcycle} className="text-primary" />
          <span>
            Assigned moto number: <b className="font-mono text-foreground">{o.motoNumber}</b>
          </span>
        </div>
      )}
      <Summary order={o} />
      <div className="between flex-wrap">
        <span>
          {o.method}
          {payerPhone ? ' · ' + payerPhone : ''}
        </span>
        <Status>{payment?.status}</Status>
      </div>
      {receiptImage && (
        <div className="grid gap-2">
          <a className="more text-sm" href={receiptImage} target="_blank" rel="noreferrer">
            View full payment receipt
          </a>
          <img
            src={receiptImage}
            alt={'Payment receipt for ' + o.id}
            className="max-h-48 w-auto rounded border object-contain bg-muted self-start"
          />
        </div>
      )}
      <small>Order receipt · {payment?.id}</small>
    </div>
  )
}
export default function Tracking({ confirmation = false }) {
  const { ref } = useParams(),
    navigate = useNavigate()
  const state = useShop()
  const order = state.orders.find((o) => o.id === ref)
  const payment = state.transactions.find((t) => t.order === ref)
  const position = stages.indexOf(order?.status)
  const canConfirmDelivery =
    order && !order.trackingOnly && order.status === 'Out for delivery' && order.motoNumber

  async function handleConfirmDelivery(delivered) {
    try {
      await state.confirmDelivery(order.id, delivered)
      if (delivered) toast.success('Order marked as delivered. Thank you!')
      else toast.error('Order marked as not delivered. Our team has been notified.')
    } catch (e) {
      toast.error(e.message)
    }
  }

  return (
    <div className="wrap page max-w-3xl">
      {confirmation && order ? (
        <div className="text-center stack mb-6">
          <Icon icon={faCircleCheck} className="text-primary text-4xl mx-auto" />
          <h1>Order placed</h1>
          <p>
            Your order reference is <b>{ref}</b>. Keep it for tracking.
          </p>
          <Button asChild>
            <Link to={'/track/' + ref}>Track order</Link>
          </Button>
        </div>
      ) : (
        <>
          <h1>Track your order</h1>
          <form
            className="flex gap-2 flex-wrap sm:flex-nowrap"
            onSubmit={(e) => {
              e.preventDefault()
              navigate('/track/' + encodeURIComponent(e.target.ref.value.trim().toUpperCase()))
            }}
          >
            <Input
              className="flex-1 min-w-36"
              key={ref}
              name="ref"
              aria-label="Order reference"
              placeholder="Enter order reference"
              defaultValue={ref}
              required
            />
            <Button>Track order</Button>
          </form>
          <p className="mt-2 mb-6 text-sm">
            {order?.trackingOnly
              ? 'Open the order from your original browser or sign in to see the full receipt.'
              : 'Keep your order reference to check progress.'}
          </p>
          {order?.status === 'Pending' && payment?.submittedAt && payment.status === 'Pending' && (
            <div className="panel mb-5 bg-amber-50 text-amber-950 font-medium" role="status">
              Receipt received. Your order is pending approval.
            </div>
          )}
          {order &&
            order.status === 'Pending' &&
            (!order.receiptImage || payment?.status === 'Failed') &&
            payment && (
              <div className="panel mb-5 between flex-wrap border-amber-300 bg-amber-50/70">
                <div className="text-sm">
                  <b className="text-amber-950 block">
                    {payment.status === 'Failed' ? 'Please send a new receipt' : 'Payment proof pending'}
                  </b>
                  <span>
                    Complete your payment and upload a receipt screenshot to verify this order.
                  </span>
                </div>
                <Button asChild size="sm">
                  <Link to={'/checkout/payment?orderId=' + encodeURIComponent(order.id)}>
                    Complete payment
                  </Link>
                </Button>
              </div>
            )}
          {order && (
            <ol className="panel mb-5">
              {order.status === 'Cancelled' ? (
                <li className="text-red-700 font-bold">Order cancelled</li>
              ) : order.status === 'Not delivered' ? (
                <li className="text-red-700 font-bold flex items-center gap-2">
                  <Icon icon={faCircleXmark} />
                  <span>
                    Marked as not delivered — our delivery team has been notified
                    {order.motoNumber ? ' (Moto: ' + order.motoNumber + ')' : ''}.
                  </span>
                </li>
              ) : (
                stages.map((stage, i) =>
                  order.delivery === 'Pickup' && i === 4 ? null : (
                    <li
                      className={
                        'flex items-center gap-4 p-2 ' +
                        (i <= position ? 'text-primary font-semibold' : 'text-dim')
                      }
                      key={stage}
                      aria-current={position === i ? 'step' : undefined}
                    >
                      <span
                        className={
                          'rounded-full size-8 grid place-items-center ' +
                          (i <= position ? 'bg-primary text-white' : 'bg-muted')
                        }
                      >
                        {i <= position ? <Icon icon={faCheck} /> : i + 1}
                      </span>
                      {order.delivery === 'Pickup'
                        ? { 'Ready for dispatch': 'Ready for pickup', Delivered: 'Collected' }[stage] ||
                          stage
                        : stage}
                    </li>
                  ),
                )
              )}
            </ol>
          )}
          {order && (order.motoNumber || canConfirmDelivery) && (
            <div className="panel mb-5 stack border-primary/30 bg-accent/40">
              {order.motoNumber && (
                <div className="flex items-center gap-3">
                  <span className="size-10 rounded-full bg-primary text-white grid place-items-center shrink-0">
                    <Icon icon={faMotorcycle} />
                  </span>
                  <div>
                    <span className="text-xs uppercase tracking-wider text-dim block font-semibold">
                      Delivery rider moto number
                    </span>
                    <strong className="text-xl font-mono text-foreground">{order.motoNumber}</strong>
                    {order.riderPhone && (
                      <a className="block text-primary font-semibold" href={'tel:' + order.riderPhone}>
                        Call rider · {order.riderPhone}
                      </a>
                    )}
                  </div>
                </div>
              )}
              {canConfirmDelivery && (
                <div className="pt-2 border-t flex items-center justify-between flex-wrap gap-3">
                  <span className="text-sm font-medium text-foreground">
                    Did you receive your order?
                  </span>
                  <div className="flex gap-2 flex-wrap">
                    <Button type="button" onClick={() => handleConfirmDelivery(true)}>
                      <Icon icon={faCheck} /> Mark as Delivered
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      onClick={() => handleConfirmDelivery(false)}
                    >
                      <Icon icon={faCircleXmark} /> Mark as Not Delivered
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}
      {order
        ? !order.trackingOnly && <Receipt order={order} />
        : ref && <Empty title="Order not found">Check the order reference and try again.</Empty>}
      <div className="mt-5">
        <More to="/shop">Continue shopping</More>
      </div>
    </div>
  )
}
