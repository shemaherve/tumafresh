import { day, id } from '../utils/format.js'
import { adjustStock, withStock } from './productService.js'
export const stages = [
  'Order placed',
  'Order confirmed',
  'Packing',
  'Ready for dispatch',
  'Out for delivery',
  'Delivered',
]
export const methods = ['MTN Mobile Money', 'Airtel Money', 'Cash on delivery']
export const paymentStates = ['Pending', 'Successful', 'Failed', 'Refunded']
export const defaults = { fee: 1500, threshold: 25000, pickup: 'KG 17 Ave, Remera, Kigali' }
export function totals(items, settings, code = '', pickup = false) {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0)
  const discount = code === 'FRESH10' ? Math.round(subtotal * 0.1) : 0
  const fee = pickup || subtotal >= settings.threshold || !subtotal ? 0 : settings.fee
  return { subtotal, discount, fee, total: subtotal + fee - discount }
}
export function cartItems(state) {
  return withStock(state)
    .filter((p) => state.cart[p.id])
    .map((p) => ({ ...p, qty: state.cart[p.id] }))
}
export function place(state, contact) {
  const cart = cartItems(state)
  if (
    !cart.length ||
    cart.some((p) => !p.active || !Number.isInteger(p.qty) || p.qty <= 0 || p.qty > p.stock)
  )
    throw Error('Please review the available quantities in your cart.')
  const ref = id('TF')
  const items = cart.map(({ id, name, price, qty, unit, category }) => ({
    id,
    name,
    price,
    qty,
    unit,
    category,
  }))
  const customer = state.customers.find((c) => c.id === state.session)
  const order = {
    ...contact,
    id: ref,
    customer: customer?.id || null,
    items,
    date: day(),
    status: stages[0],
    ...totals(items, state.settings, state.coupon, contact.delivery === 'Pickup'),
  }
  const transaction = {
    id: id('TX'),
    order: ref,
    status: order.method === methods[2] ? 'Pending' : 'Successful',
  }
  return {
    orders: [order, ...state.orders],
    transactions: [transaction, ...state.transactions],
    cart: {},
    coupon: '',
    notifications: [{ id: ref, message: 'New order from ' + order.name }, ...state.notifications],
  }
}
export function transition(state, ref, status) {
  const order = state.orders.find((o) => o.id === ref)
  if (!order) throw Error('Order not found.')
  if (order.status === status) return {}
  if (
    ['Cancelled', 'Delivered'].includes(order.status) ||
    (status !== 'Cancelled' && stages.indexOf(status) !== stages.indexOf(order.status) + 1)
  )
    throw Error('Invalid order transition.')
  const allocations = [...(order.allocations || [])]
  let inventory = { batches: state.batches, movements: state.movements }
  if (status === 'Order confirmed') {
    for (const item of order.items) {
      let left = item.qty
      const batches = inventory.batches
        .filter((b) => b.product === item.id && b.qty && b.expires >= day())
        .sort((a, b) => a.expires.localeCompare(b.expires))
      for (const batch of batches) {
        const qty = Math.min(left, batch.qty)
        inventory = adjustStock(inventory, item.id, batch.id, -qty, 'Order ' + ref)
        allocations.push({ product: item.id, batch: batch.id, qty })
        left -= qty
        if (!left) break
      }
      if (left) throw Error('Insufficient stock for ' + item.name)
    }
  }
  if (status === 'Cancelled')
    for (const a of allocations)
      inventory = adjustStock(inventory, a.product, a.batch, a.qty, 'Cancelled ' + ref)
  return {
    ...inventory,
    orders: state.orders.map((o) => (o.id === ref ? { ...o, status, allocations } : o)),
  }
}
export function transactionsFor(state) {
  return state.transactions.map((tx) => ({ ...state.orders.find((o) => o.id === tx.order), ...tx }))
}

export function deliveredUnits(orders) {
  const sales = {}
  for (const order of orders) {
    if (order.status !== 'Delivered') continue
    for (const product of order.items) sales[product.id] = (sales[product.id] || 0) + product.qty
  }
  return sales
}
