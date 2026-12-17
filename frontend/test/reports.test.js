import test from 'node:test'
import assert from 'node:assert/strict'
import { salesTotals } from '../src/services/reportService.js'

test('sales totals use each purchase price, retain empty categories and count uncategorized products', () => {
  const categories = [{ id: 'fruit' }, { id: 'dairy' }]
  const { sales, units } = salesTotals(
    [
      { items: [{ id: 'apple', category: 'fruit', qty: 2, price: 500 }] },
      {
        items: [
          { id: 'apple', category: 'fruit', qty: 3, price: 600 },
          { id: 'bread', category: 'removed', qty: 1, price: 750 },
        ],
      },
    ],
    categories,
  )
  assert.deepEqual(sales, [
    { id: 'fruit', qty: 5, amount: 2800 },
    { id: 'dairy', qty: 0, amount: 0 },
  ])
  assert.equal(units.get('apple'), 5)
  assert.equal(units.get('bread'), 1)
  assert.deepEqual(categories[0], { id: 'fruit' })
})
