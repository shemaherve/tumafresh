import { day, id } from '../utils/format.js'
export function available(batches, product) {
  const today = day()
  return batches.reduce((sum, b) => (b.product === product && b.expires >= today ? sum + b.qty : sum), 0)
}
export const stockStatus = (p) =>
  !p.stock ? 'Out of stock' : p.stock <= p.minimum ? 'Low stock' : 'In stock'
export const expiryStatus = (b) =>
  b.expires < day() ? 'Expired' : b.expires <= day(3) ? 'Expiring soon' : 'In stock'
export function withStock({ products, batches, categories }) {
  const today = day()
  const quantities = new Map()
  for (const batch of batches) {
    if (batch.expires >= today)
      quantities.set(batch.product, (quantities.get(batch.product) || 0) + batch.qty)
  }
  const names = new Map(categories.map((c) => [c.id, c.name]))
  return products.map((p) => ({
    ...p,
    stock: p.stock ?? quantities.get(p.id) ?? 0,
    categoryName: names.get(p.category),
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
