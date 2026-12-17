import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { toast } from 'sonner'
import { z } from 'zod'
import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button, Field, Select, More } from '@/components/common/Shared'
import { NoItems } from './Cart'
import { contact, Fields } from '@/components/customer/Forms'
import AddressFields, { address } from '@/components/customer/AddressFields'
import { addressDefaults } from '@/services/locations'
import { useShop, useCustomer } from '@/stores/shop'
import { methods, totals, cartItems } from '@/services/orderService'
import { Summary } from '@/components/customer/Summary'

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
export default function Checkout() {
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
  async function submit(values) {
    try {
      const ref = await state.placeOrder(pickup ? { ...values, address: settings.pickup } : values)
      navigate('/checkout/payment?orderId=' + encodeURIComponent(ref), { replace: true })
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
              <p className="text-sm">Use the contact details for this order.</p>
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
          </div>
          <aside className="panel">
            <Summary order={{ items, ...totals(items, settings, state.coupon, pickup) }}>
              <Button disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? 'Preparing order…' : 'Proceed to payment'}
              </Button>
              <More to="/cart">Review cart</More>
            </Summary>
          </aside>
        </form>
      </FormProvider>
    </div>
  )
}
