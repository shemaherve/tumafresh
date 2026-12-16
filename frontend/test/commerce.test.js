import test from 'node:test'
import assert from 'node:assert/strict'
import {
  catalogSeed,
  adjustStock,
  withStock,
  available,
  expiryStatus,
} from '../src/services/productService.js'
import { orderSeed } from '../src/data/orders.js'
import {
  totals,
  place,
  transition,
  stages,
  methods,
  defaults,
  transactionsFor,
} from '../src/services/orderService.js'
import { customers } from '../src/data/people.js'
import { day } from '../src/utils/format.js'
const fresh = () => ({
  ...orderSeed(catalogSeed()),
  customers,
  cart: { 1: 2 },
  session: customers[0].id,
  coupon: 'FRESH10',
})
function ordered(method = methods[0]) {
  const state = fresh()
  return { ...state, ...place(state, { method, delivery: 'Delivery', name: customers[0].name }) }
}
const stock = (state) => available(state.batches, '1')
function advance(state, status) {
  return { ...state, ...transition(state, state.orders[0].id, status) }
}
test('free delivery threshold uses subtotal and discounts are rounded in RWF', () => {
  const price = (n, code, pickup) => totals([{ price: n, qty: 1 }], defaults, code, pickup)
  assert.equal(price(25000, 'FRESH10').total, 22500)
  assert.equal(price(1255, 'FRESH10', true).total, 1129)
  assert.equal(price(1255, 'INVALID').total, 2755)
})
test('checkout snapshots prices, creates a transaction and clears the cart', () => {
  const state = ordered()
  assert.deepEqual(state.cart, {})
  assert.equal(state.coupon, '')
  assert.equal(state.orders[0].total, 3660)
  assert.equal(stock(state), stock(fresh()))
  const [tx] = transactionsFor(state)
  assert.equal(tx.order, state.orders[0].id)
  assert.equal(tx.status, 'Successful')
  assert.equal(tx.total, 3660)
  assert.equal(ordered(methods[2]).transactions[0].status, 'Pending')
})
test('cannot purchase an empty cart, archived items or more than saleable units', () => {
  const state = fresh()
  for (const cart of [{}, { 1: stock(state) + 1 }, { 20: 1 }, { 1: -1 }, { 2: 1.5 }])
    assert.throws(() => place({ ...state, cart }, {}))
  assert.throws(() =>
    place({ ...state, products: state.products.map((p) => ({ ...p, active: false })) }, {}),
  )
})
test('order confirmation draws from earliest usable batch and cancellation restores exact quantities', () => {
  let state = ordered()
  state = {
    ...state,
    ...adjustStock(state, '1', 'first', 1, 'Received', { received: day(), expires: day(1) }),
  }
  const before = stock(state)
  const confirmed = advance(state, stages[1])
  assert.equal(stock(confirmed), before - 2)
  assert.equal(confirmed.orders[0].allocations[0].batch, 'first')
  assert.equal(stock(advance(confirmed, stages[1])), before - 2)
  const cancelled = advance(advance(confirmed, 'Packing'), 'Cancelled')
  assert.equal(stock(cancelled), before)
  assert.equal(cancelled.batches.find((b) => b.id === 'first').qty, 1)
  assert.equal(stock(advance(cancelled, 'Cancelled')), before)
  assert.equal(cancelled.transactions[0].status, 'Successful')
  assert.throws(() => advance(cancelled, stages[1]))
})
test('fulfillment never double deducts or updates payment', () => {
  let state = ordered(methods[2])
  const before = stock(state)
  for (const step of stages.slice(1)) {
    state = advance(state, step)
    assert.equal(stock(state), before - 2)
  }
  assert.equal(state.transactions[0].status, 'Pending')
  assert.throws(() => advance(state, 'Cancelled'))
})
test('expired lots are excluded and invalid movements are rejected', () => {
  const state = fresh()
  const bad = state.batches.find((b) => expiryStatus(b) === 'Expired')
  assert.equal(available([bad], bad.product), 0)
  assert.equal(withStock(state)[0].stock, 32)
  assert.throws(() => adjustStock(state, bad.product, bad.id, -99, 'Damaged'))
  assert.throws(() => adjustStock(state, '2', bad.id, 1, 'Received'))
  assert.throws(() =>
    adjustStock(state, '1', 'X', 10, 'Received', { received: day(), expires: day(-2) }),
  )
})
test('failed allocation leaves all batches intact and cancellation before confirmation has no effect', () => {
  const state = ordered()
  state.orders[0].items.push({ id: '20', qty: 1, name: 'Salmon' })
  const before = structuredClone(state.batches)
  assert.throws(() => advance(state, stages[1]), /Insufficient/)
  assert.deepEqual(state.batches, before)
  assert.deepEqual(advance(state, 'Cancelled').batches, before)
})
