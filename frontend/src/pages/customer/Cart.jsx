import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { Button, Input, More, Empty } from '@/components/common/Shared'
import { Quantity } from '@/components/customer/Products'
import { useShop } from '@/stores/shop'
import { money } from '@/utils/format'
import { totals, cartItems } from '@/services/orderService'
import { Summary } from '@/components/customer/Summary'

export function NoItems() {
  return (
    <div className="page wrap">
      <Empty title="Your cart is empty">
        <More to="/shop">Start shopping</More>
      </Empty>
    </div>
  )
}
export function Cart() {
  const state = useShop(),
    { coupon, settings, patch, setQty } = state
  const items = cartItems(state)
  if (!items.length) return <NoItems />
  const bad = items.some((p) => p.stock < p.qty || !p.active)
  return (
    <div className="wrap page">
      <h1>Shopping cart</h1>
      <div className="checkout">
        <section>
          <div className="panel mb-6">
            {items.map((p) => (
              <div key={p.id} className="cart-row">
                <img src={p.images[0]} alt="" />
                <div className="grow">
                  <Link className="font-bold" to={'/product/' + p.id}>
                    {p.name}
                  </Link>
                  <p>
                    {money(p.price)} / {p.unit}
                  </p>
                  <button className="text-red-700 text-sm" onClick={() => setQty(p.id, 0)}>
                    Remove
                  </button>
                  {(!p.active || p.qty > p.stock) && (
                    <p className="text-red-700">{p.active ? p.stock : 0} available</p>
                  )}
                </div>
                <Quantity qty={p.qty} max={p.active ? p.stock : 0} onChange={(q) => setQty(p.id, q)} />
                <b>{money(p.qty * p.price)}</b>
              </div>
            ))}
          </div>
          <More to="/shop">Continue shopping</More>
        </section>
        <aside className="panel">
          <Summary order={totals(items, settings, coupon)}>
            {coupon ? (
              <button onClick={() => patch({ coupon: '' })} className="text-primary">
                Remove FRESH10
              </button>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (e.target.code.value.trim().toUpperCase() !== 'FRESH10')
                    return toast.error('Invalid code. Try FRESH10.')
                  patch({ coupon: 'FRESH10' })
                  toast.success('10% discount applied')
                }}
                className="flex gap-2"
              >
                <Input aria-label="Discount code" name="code" required placeholder="Discount code" />
                <Button variant="outline">Apply</Button>
              </form>
            )}
            {bad ? (
              <p role="alert">Remove unavailable items or reduce quantities before checkout.</p>
            ) : (
              <Button asChild>
                <Link to="/checkout">Proceed to checkout</Link>
              </Button>
            )}
          </Summary>
        </aside>
      </div>
    </div>
  )
}
