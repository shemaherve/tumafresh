import { useRef, useState } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { FormProvider, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Button, More, Modal, Empty, Status, Skeleton } from '@/components/common/Shared'
import ProfileHeader from '@/components/customer/ProfileHeader'
import ProfileForm from '@/components/customer/ProfileForm'
import '@/styles/profile.css'
import AddressFields, { address } from '@/components/customer/AddressFields'
import { addressDefaults } from '@/services/locations'
import { useCustomer, useShop } from '@/stores/shop'
import { money, id, dateText, formatAddress } from '@/utils/format'
import { api } from '@/services/api'
import { Receipt } from './Tracking'

function AddressForm({ values, onSave }) {
  const form = useForm({ resolver: zodResolver(address), defaultValues: values })
  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={form.handleSubmit((values) => onSave(values))} className="stack">
        <AddressFields />
        <Button disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? 'Saving…' : 'Save changes'}
        </Button>
      </form>
    </FormProvider>
  )
}
const tabs = {
  '': 'Overview',
  profile: 'Overview',
  addresses: 'Saved addresses',
  orders: 'My orders',
  settings: 'Settings',
  coupons: 'Coupons',
  transactions: 'Transaction history',
}

function AccountSettings({ customer }) {
  const { subscribers, patch, clearAuth } = useShop()
  const email = customer.email.toLowerCase()
  const subscribed = subscribers.includes(email)
  return (
    <div className="panel stack">
      <h3>Email preferences</h3>
      {email ? (
        <label className="flex gap-3 items-center">
          <input
            type="checkbox"
            checked={subscribed}
            onChange={() => {
              patch({
                subscribers: subscribed
                  ? subscribers.filter((s) => s !== email)
                  : [...subscribers, email],
              })
              toast.success('Email preferences saved')
            }}
          />
          Subscribe to seasonal offers and weekly savings
        </label>
      ) : (
        <More to="/account/profile">Add an email to receive offers</More>
      )}
      <hr />
      <h3>Shopping</h3>
      <More to="/account/coupons">Coupons</More>
      <More to="/wishlist">Wishlist</More>
      <More to="/account/addresses">Manage saved addresses</More>
      <hr />
      <Button className="self-start" variant="outline" onClick={() => clearAuth()}>
        Sign out
      </Button>
    </div>
  )
}

function Coupons() {
  const { coupon, patch, cart } = useShop()
  const applied = coupon === 'FRESH10'
  return (
    <div className="panel stack">
      <h3>10% off your groceries</h3>
      <p>
        Use <strong>FRESH10</strong> on your basket before delivery fees.
      </p>
      <div className="flex gap-5 items-center flex-wrap">
        <Button
          variant={applied ? 'outline' : 'default'}
          onClick={() => {
            patch({ coupon: applied ? '' : 'FRESH10' })
            toast.success(applied ? 'Coupon removed' : '10% discount applied to your cart')
          }}
        >
          {applied ? 'Remove coupon' : 'Apply coupon'}
        </Button>
        {Object.keys(cart).length ? <More to="/cart">View cart</More> : <More to="/shop">Shop now</More>}
      </div>
    </div>
  )
}
export default function Account() {
  const customer = useCustomer(),
    state = useShop(),
    { tab = '', ref } = useParams(),
    location = useLocation()
  const [edit, setEdit] = useState(null)
  const startedSignedIn = useRef(!!customer)
  if (!state.authReady) return <Skeleton />
  // Signing out updates the store before navigation completes. Don't reopen sign-in.
  if (!customer && startedSignedIn.current) return <Navigate to="/" replace />
  if (!customer) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  if (!Object.hasOwn(tabs, tab)) return <Navigate to="/account" replace />
  const orders = state.orders.filter((o) => o.customer === customer.id)
  const order = orders.find((o) => o.id === ref)
  async function saveAddress(values, removeId) {
    const existing = addresses.find((a) => a.id === edit?.id)
    const url = '/auth/addresses'
    try {
      const { data } = removeId
        ? await api.delete(url + '/' + removeId)
        : existing
          ? await api.put(url + '/' + existing.id, values)
          : await api.post(url, values)
      state.setAuth({ ...customer, addresses: data.addresses })
      toast.success('Changes saved')
      setEdit(null)
    } catch (error) {
      toast.error(error.message)
    }
  }
  const addresses = customer.addresses
  return (
    <div className="account-page">
      <div className="wrap account-content">
        <ProfileHeader customer={customer} tab={tab} />
        {!tab || tab === 'profile' ? (
          <ProfileForm key={customer.id} customer={customer} />
        ) : (
          <section className="stack min-w-0">
            <div className="between flex-wrap">
              <h2>{tabs[tab]}</h2>
              {tab === 'orders' && !ref && <More to="/account/transactions">Transaction history</More>}
              {(tab === 'transactions' || ref) && <More to="/account/orders">All orders</More>}
              {tab === 'coupons' && <More to="/account/settings">Back to settings</More>}
            </div>
            {tab === 'settings' && <AccountSettings customer={customer} />}
            {tab === 'coupons' && <Coupons />}
            {tab === 'addresses' && (
              <>
                {addresses.map((a) => (
                  <article key={a.id} className="panel stack">
                    <p>{formatAddress(a)}</p>
                    <div className="flex gap-3">
                      <Button variant="outline" onClick={() => setEdit(a)}>
                        Edit
                      </Button>
                      <Button variant="ghost" onClick={() => saveAddress(null, a.id)}>
                        Remove
                      </Button>
                    </div>
                  </article>
                ))}
                <Button onClick={() => setEdit({ id: id('A') })}>Add address</Button>
                <Modal title="Delivery address" open={edit} onClose={() => setEdit(null)}>
                  <AddressForm values={addressDefaults(edit, state.location)} onSave={saveAddress} />
                </Modal>
              </>
            )}
            {ref ? (
              order ? (
                <>
                  <Receipt order={order} />
                  <More to={'/track/' + ref}>Track order</More>
                </>
              ) : (
                <Empty title="Order not found" />
              )
            ) : (
              ['orders', 'transactions'].includes(tab) &&
              (orders.length ? (
                orders.map((o) => {
                  const tx = state.transactions.find((t) => t.order === o.id),
                    payment = tab === 'transactions'
                  return (
                    <Link
                      key={o.id}
                      to={'/account/orders/' + o.id}
                      className="panel between flex-wrap hover:border-primary"
                    >
                      <div>
                        <b>{payment ? tx.id : o.id}</b>
                        <p>
                          {dateText(o.date)} · {o.method} {payment && o.id}
                        </p>
                      </div>
                      <b>{money(o.total)}</b>
                      <Status>{payment ? tx.status : o.status}</Status>
                    </Link>
                  )
                })
              ) : (
                <Empty title="No orders yet">
                  <More to="/shop">Start shopping</More>
                </Empty>
              ))
            )}
          </section>
        )}
      </div>
    </div>
  )
}
