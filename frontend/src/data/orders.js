import { day } from '../utils/format.js'
import { customers } from './people.js'
import { totals, defaults, stages, methods } from '../services/orderService.js'
// Keep the latest seven days varied for both charts.
const recentDates = [-6, -5, -5, -5, -4, -4, -3, -3, -3, -3, -2, -1, -1, -1, 0, 0]
export function orderSeed(catalog) {
  let state = { ...catalog, orders: [], transactions: [], settings: defaults, notifications: [] }
  for (let i = 0; i < 36; i++) {
    const c = customers[i % customers.length],
      ref = 'TF-' + (1001 + i)
    const items = [1 + (i % 9), 11 + ((i * 3) % 20)].map((n, j) => {
      const p = catalog.products[n - 1]
      return {
        id: p.id,
        name: p.name,
        price: p.price,
        category: p.category,
        unit: p.unit,
        qty: j ? 1 : 2,
      }
    })
    const status = i < 25 ? 'Delivered' : i === 26 ? 'Cancelled' : stages[(35 - i) % 5]
    const method = methods[i % 3]
    const payment =
      i === 26 ? 'Refunded' : i === 35 ? 'Failed' : i >= 25 && i % 3 === 2 ? 'Pending' : 'Successful'
    const order = {
      ...c.addresses[0],
      id: ref,
      customer: c.id,
      name: c.name,
      email: c.email,
      phone: c.phone,
      delivery: 'Delivery',
      time: '14:00 – 17:00',
      items,
      method,
      date: day(i < 20 ? Math.floor(i / 2) - 16 : recentDates[i - 20]),
      status,
      ...totals(items, defaults),
    }
    // Starting batch counts are net of historical sales. Keep allocations for open orders.
    if (stages.slice(1, 5).includes(status))
      order.allocations = items.map((item) => ({
        product: item.id,
        batch: catalog.batches.find((b) => b.product === item.id).id,
        qty: item.qty,
      }))
    if (status === 'Out for delivery' || status === 'Delivered')
      order.motoNumber = 'RA ' + (410 + i) + ' B'
    state.orders.unshift(order)
    state.transactions.unshift({ id: 'TX-' + (8101 + i), order: ref, status: payment })
  }
  state.notifications = state.orders
    .filter((o) => o.status === stages[0])
    .map((o) => ({ id: o.id, message: 'New order from ' + o.name }))
  return state
}
