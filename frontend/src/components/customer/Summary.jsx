import { money } from '@/utils/format'

export function Summary({ order, children }) {
  return (
    <div className="stack">
      <h3>Order summary</h3>
      {order.items?.map((p) => (
        <div className="between text-sm" key={p.id}>
          <span>
            {p.qty} × {p.name} / {p.unit}
          </span>
          <b>{money(p.price * p.qty)}</b>
        </div>
      ))}
      <hr />
      <div className="between">
        <span>Subtotal</span>
        {money(order.subtotal)}
      </div>
      {!!order.discount && (
        <div className="between text-primary">
          <span>Discount</span>−{money(order.discount)}
        </div>
      )}
      <div className="between">
        <span>Delivery fee</span>
        {order.fee ? money(order.fee) : 'Free'}
      </div>
      <hr />
      <div className="between font-bold text-lg">
        <span>Total</span>
        {money(order.total)}
      </div>
      {children}
    </div>
  )
}
