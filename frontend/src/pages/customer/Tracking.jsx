import { Link, useParams, useNavigate } from 'react-router-dom'
import { faCheck, faCircleCheck } from '@fortawesome/free-solid-svg-icons'
import { useShop } from '@/stores/shop'
import { stages } from '@/services/orderService'
import { Button, Input, More, Empty, Status, Icon } from '@/components/common/Shared'
import { Summary } from './Cart'
import { dateText, formatAddress } from '@/utils/format'
export function Receipt({ order: o }) {
  const payment = useShop((s) => s.transactions.find((t) => t.order === o.id))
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
      <Summary order={o} />
      <div className="between">
        <span>{o.method}</span>
        <Status>{payment?.status}</Status>
      </div>
      <small>Demo receipt · {payment?.id}</small>
    </div>
  )
}
export default function Tracking({ confirmation = false }) {
  const { ref } = useParams(),
    navigate = useNavigate()
  const order = useShop((s) => s.orders.find((o) => o.id === ref))
  const position = stages.indexOf(order?.status)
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
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              navigate('/track/' + encodeURIComponent(e.target.ref.value.trim().toUpperCase()))
            }}
          >
            <Input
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
            Try demo order{' '}
            <Link className="more" to="/track/TF-1033">
              TF-1033
            </Link>
          </p>
          {order && (
            <ol className="panel mb-5">
              {order.status === 'Cancelled' ? (
                <li className="text-red-700 font-bold">Order cancelled</li>
              ) : (
                stages.map((stage, i) => (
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
                    {stage}
                  </li>
                ))
              )}
            </ol>
          )}
        </>
      )}
      {order ? (
        <Receipt order={order} />
      ) : (
        ref && <Empty title="Order not found">Check the order reference and try again.</Empty>
      )}
      <div className="mt-5">
        <More to="/shop">Continue shopping</More>
      </div>
    </div>
  )
}
