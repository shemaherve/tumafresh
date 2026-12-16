import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'
import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button, Field, Input, Select, More, Empty } from '@/components/common/Shared'
import { Quantity } from '@/components/customer/Products'
import { contact, Fields } from '@/components/customer/Forms'
import AddressFields, { address } from '@/components/customer/AddressFields'
import { addressDefaults } from '@/services/locations'
import { useShop, useCustomer } from '@/stores/shop'
import { money } from '@/utils/format'
import { methods, totals, cartItems } from '@/services/orderService'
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
function NoItems() {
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
const checkout = contact
  .extend({
    delivery: z.enum(['Delivery', 'Pickup']),
    method: z.enum(methods),
    time: z.string().min(1),
    instructions: z.string().max(300),
  })
  .and(
    z.discriminatedUnion('delivery', [
      z.object({ delivery: z.literal('Pickup') }),
      address.safeExtend({ delivery: z.literal('Delivery') }),
    ]),
  )
export function Checkout() {
  const state = useShop(),
    customer = useCustomer(),
    navigate = useNavigate()
  const items = cartItems(state),
    { settings, location } = state
  const [pickup, setPickup] = useState(false)
  const form = useForm({
    resolver: zodResolver(checkout),
    defaultValues: {
      name: customer?.name,
      email: customer?.email,
      phone: customer?.phone,
      delivery: 'Delivery',
      method: methods[0],
      ...addressDefaults(customer?.addresses[0], location),
    },
  })
  if (!items.length) return <NoItems />
  function submit(values) {
    try {
      const ref = state.placeOrder(pickup ? { ...values, address: settings.pickup } : values)
      navigate('/confirmation/' + ref, { replace: true })
    } catch (e) {
      toast.error(e.message)
    }
  }
  return (
    <div className="wrap page">
      <h1>Checkout</h1>
      <FormProvider {...form}>
        <form
          noValidate
          onSubmit={form.handleSubmit(submit, () =>
            toast.error('Please check your contact and delivery details.'),
          )}
          className="checkout"
        >
          <div className="stack">
            <section className="panel stack">
              <h3>Contact information</h3>
              <p className="text-sm">Demo checkout. Use sample contact details.</p>
              <Fields schema={contact} />
            </section>
            <section className="panel stack">
              <h3>Delivery or pickup</h3>
              <div className="flex gap-6">
                {['Delivery', 'Pickup'].map((v) => (
                  <label key={v}>
                    <input
                      type="radio"
                      value={v}
                      {...form.register('delivery', {
                        onChange: (e) => setPickup(e.target.value === 'Pickup'),
                      })}
                    />{' '}
                    {v}
                  </label>
                ))}
              </div>
              {pickup ? (
                <p>Pick up at {settings.pickup}</p>
              ) : (
                <>
                  {!!customer?.addresses.length && (
                    <Select
                      aria-label="Saved addresses"
                      placeholder="Use a saved address"
                      value=""
                      options={customer.addresses.map((a) => ({ id: a.id, name: a.address }))}
                      onChange={(e) => {
                        const saved = customer.addresses.find((a) => a.id === e.target.value)
                        const values = addressDefaults(saved, location)
                        for (const [key, value] of Object.entries(values)) form.setValue(key, value)
                        form.clearErrors(Object.keys(values))
                      }}
                    />
                  )}
                  <div className="form-grid">
                    <AddressFields />
                  </div>
                </>
              )}
              <Field label="Preferred time">
                <Select
                  options={[
                    'Next available',
                    '08:00 – 11:00',
                    '11:00 – 14:00',
                    '14:00 – 17:00',
                    '17:00 – 19:00',
                  ]}
                  {...form.register('time')}
                />
              </Field>
              <Field label="Additional instructions (optional)">
                <textarea maxLength={300} className="field" {...form.register('instructions')} />
              </Field>
            </section>
            <section className="panel stack">
              <h3>Payment method</h3>
              {methods.map((m) => (
                <label key={m}>
                  <input type="radio" {...form.register('method')} value={m} /> {m}
                </label>
              ))}
              <p>Simulated payment only. No money will be collected.</p>
            </section>
          </div>
          <aside className="panel">
            <Summary order={{ items, ...totals(items, settings, state.coupon, pickup) }}>
              <Button disabled={form.formState.isSubmitting}>Place order</Button>
              <More to="/cart">Review cart</More>
            </Summary>
          </aside>
        </form>
      </FormProvider>
    </div>
  )
}
