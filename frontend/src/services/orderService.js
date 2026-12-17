import { day, id } from '../utils/format.js'
import { adjustStock, withStock } from './productService.js'
export const stages = [
  'Pending',
  'Order confirmed',
  'Packing',
  'Ready for dispatch',
  'Out for delivery',
  'Delivered',
]
export const methods = ['Airtel Money', 'MTN Mobile Money', 'BK (Bank of Kigali)']
export function paymentOptions(settings) {
  return [settings.airtelCode, settings.mtnCode, settings.bkCode].map((ussd, i) => ({
    id: methods[i],
    label: methods[i],
    ussd,
    instructionTitle: i === 2 ? 'Bank transfer' : 'Merchant code',
    dialUri: 'tel:' + encodeURIComponent(ussd),
    scanLabel: 'Scan to dial ' + methods[i],
    merchantName: settings.merchantName,
    account: i === 2 ? settings.bkAccount : undefined,
  }))
}
export const paymentStates = ['Pending', 'Successful', 'Failed', 'Refunded']
export const defaults = { fee: 1500, threshold: 25000, pickup: 'KG 17 Ave, Remera, Kigali' }
export function totals(items, settings, code = '', pickup = false) {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0)
  const discount = code === 'FRESH10' ? Math.round(subtotal * 0.1) : 0
  const fee = pickup || subtotal >= settings.threshold || !subtotal ? 0 : settings.fee
  return { subtotal, discount, fee, total: subtotal + fee - discount }
}
export function cartItems(state) {
  const products = state.products.filter((p) => state.cart[p.id])
  return withStock({ ...state, products }).map((p) => ({ ...p, qty: state.cart[p.id] }))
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
    method: contact.method || methods[0],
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
    status: 'Pending',
  }
  return {
    orders: [order, ...state.orders],
    transactions: [transaction, ...state.transactions],
    cart: {},
    coupon: '',
    notifications: [{ id: ref, message: 'New order from ' + order.name }, ...state.notifications],
  }
}
export function submitPayment(state, ref, { method, phone, receiptImage }) {
  const order = state.orders.find((o) => o.id === ref)
  if (!order) throw Error('Order not found.')
  if (['Cancelled', 'Delivered'].includes(order.status))
    throw Error('Cannot submit payment for a closed order.')
  const cleanPhone = String(phone || '').trim()
  if (!cleanPhone) throw Error('Enter the phone number used for payment.')
  if (!receiptImage) throw Error('Upload a payment screenshot or receipt.')
  const chosenMethod = method || order.method || methods[0]
  return {
    orders: state.orders.map((o) =>
      o.id === ref
        ? { ...o, method: chosenMethod, paymentPhone: cleanPhone, receiptImage, status: stages[0] }
        : o,
    ),
    transactions: state.transactions.map((t) =>
      t.order === ref
        ? {
            ...t,
            method: chosenMethod,
            payerPhone: cleanPhone,
            receiptImage,
            submittedAt: day(),
            status: 'Pending',
          }
        : t,
    ),
    notifications: [
      { id: ref, message: 'Payment receipt submitted for ' + ref + ' by ' + order.name },
      ...state.notifications.filter((n) => n.id !== ref),
    ],
  }
}
export function transition(state, ref, status) {
  const order = state.orders.find((o) => o.id === ref)
  if (!order) throw Error('Order not found.')
  if (order.status === status) return {}
  const fromNotDelivered =
    order.status === 'Not delivered' && ['Out for delivery', 'Delivered', 'Cancelled'].includes(status)
  if (
    ['Cancelled', 'Delivered'].includes(order.status) ||
    (!fromNotDelivered &&
      status !== 'Cancelled' &&
      stages.indexOf(status) !== stages.indexOf(order.status) + 1)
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
export function approveOrder(state, ref) {
  const order = state.orders.find((o) => o.id === ref)
  if (!order) throw Error('Order not found.')
  const orderUpdate = order.status === stages[0] ? transition(state, ref, stages[1]) : {}
  return {
    ...orderUpdate,
    transactions: state.transactions.map((t) =>
      t.order === ref ? { ...t, status: 'Successful', approvedAt: day() } : t,
    ),
  }
}
export function assignMoto(state, ref, motoNumber) {
  const order = state.orders.find((o) => o.id === ref)
  if (!order) throw Error('Order not found.')
  if (order.delivery !== 'Delivery') throw Error('Only delivery orders require a moto number.')
  if (order.status === stages[0]) throw Error('Approve and confirm the order before assigning a moto.')
  if (['Cancelled', 'Delivered'].includes(order.status))
    throw Error('Cannot assign a moto to a closed order.')
  const plate = String(motoNumber || '')
    .trim()
    .toUpperCase()
  if (!plate) throw Error('Enter a moto number.')
  return {
    orders: state.orders.map((o) =>
      o.id === ref ? { ...o, motoNumber: plate, status: 'Out for delivery', dispatchedAt: day() } : o,
    ),
  }
}
export function confirmDelivery(state, ref, delivered) {
  const order = state.orders.find((o) => o.id === ref)
  if (!order) throw Error('Order not found.')
  if (['Pending', 'Cancelled', 'Delivered'].includes(order.status))
    throw Error('This order cannot be updated right now.')
  if (!order.motoNumber && order.status !== 'Out for delivery')
    throw Error('Order is not out for delivery yet.')
  if (delivered) {
    return {
      orders: state.orders.map((o) =>
        o.id === ref
          ? { ...o, status: 'Delivered', deliveredAt: day(), customerDeliveryStatus: 'Delivered' }
          : o,
      ),
    }
  }
  return {
    orders: state.orders.map((o) =>
      o.id === ref
        ? {
            ...o,
            status: 'Not delivered',
            deliveryIssueAt: day(),
            customerDeliveryStatus: 'Not delivered',
          }
        : o,
    ),
    notifications: [
      { id: ref, message: 'Order ' + ref + ' marked as not delivered by ' + order.name },
      ...state.notifications.filter((n) => n.id !== ref),
    ],
  }
}
export function transactionsFor(state) {
  const orders = new Map(state.orders.map((order) => [order.id, order]))
  return state.transactions.map((tx) => ({
    ...orders.get(tx.order),
    ...tx,
    orderStatus: orders.get(tx.order)?.status,
    date: tx.approvedAt
      ? new Date(Date.parse(tx.approvedAt) + 7200000).toISOString().slice(0, 10)
      : orders.get(tx.order)?.date,
  }))
}

export function deliveredUnits(orders) {
  const sales = {}
  for (const order of orders) {
    if (order.status !== 'Delivered') continue
    for (const product of order.items) sales[product.id] = (sales[product.id] || 0) + product.qty
  }
  return sales
}
