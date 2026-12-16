import { products, batches, categories, suppliers } from '../data/catalog.js'
import { day, id } from '../utils/format.js'
export function catalogSeed() {
  const movements = batches
    .filter((b) => b.qty)
    .map((b) => ({
      id: 'IN-' + b.id,
      product: b.product,
      batch: b.id,
      qty: b.qty,
      date: b.received,
      reason: 'Received',
    }))
  return { products, categories, suppliers, batches, movements }
}
export function available(batches, product) {
  const today = day()
  return batches.reduce((sum, b) => (b.product === product && b.expires >= today ? sum + b.qty : sum), 0)
}
export const stockStatus = (p) =>
  !p.stock ? 'Out of stock' : p.stock <= p.minimum ? 'Low stock' : 'In stock'
export const expiryStatus = (b) =>
  b.expires < day() ? 'Expired' : b.expires <= day(3) ? 'Expiring soon' : 'In stock'
export function withStock(state) {
  return state.products.map((p) => ({
    ...p,
    stock: available(state.batches, p.id),
    categoryName: state.categories.find((c) => c.id === p.category)?.name,
  }))
}
// Every stock change is recorded against a batch. Never mutate the original state.
export function adjustStock(state, product, batch, qty, reason, dates = {}) {
  const found = state.batches.find((b) => b.id === batch)
  if (!Number.isInteger(qty) || !qty) throw Error('Enter a non-zero whole quantity.')
  if (found && found.product !== product) throw Error('Batch number belongs to another product.')
  if (
    !found &&
    (!dates.received || !dates.expires || dates.received > day() || dates.expires < dates.received)
  )
    throw Error('Check the received and expiration dates.')
  const next = { ...(found || { id: batch, product, qty: 0, ...dates }), qty: (found?.qty || 0) + qty }
  if (next.qty < 0) throw Error('Not enough units in this batch.')
  const movement = { id: id('MOV'), date: day(), product, batch, qty, reason }
  return {
    batches: [next, ...state.batches.filter((b) => b.id !== batch)],
    movements: [movement, ...state.movements],
  }
}
export function changeQuantity(state, product, delta, dates) {
  if (delta > 0) return adjustStock(state, product, id('LOT'), delta, 'Adjustment', dates)
  let next = state
  for (const batch of state.batches
    .filter((b) => b.product === product && b.qty && b.expires >= day())
    .sort((a, b) => a.expires.localeCompare(b.expires))) {
    const qty = Math.min(batch.qty, -delta)
    if (qty) next = adjustStock(next, product, batch.id, -qty, 'Adjustment')
    delta += qty
  }
  if (delta) throw Error('Not enough usable stock.')
  return { batches: next.batches, movements: next.movements }
}
