import test from 'node:test'
import assert from 'node:assert/strict'
import { kigaliDay, storeSettings, settingsSchema, takeStock } from '../src/lib/store.js'
import { databaseOptions } from '../src/lib/databaseOptions.js'

test('PostgreSQL connection timeout preserves existing options and explicit overrides', () => {
  const url = 'postgresql://localhost/test'
  assert.equal(databaseOptions(url).datasourceUrl, url + '?connect_timeout=15&pool_timeout=20')
  const tls = url + '?sslmode=require'
  assert.equal(databaseOptions(tls).datasourceUrl, tls + '&connect_timeout=15&pool_timeout=20')
  const custom = tls + '&connect_timeout=20&pool_timeout=30'
  assert.equal(databaseOptions(custom).datasourceUrl, custom)
})

test('order approval decrements the earliest usable stock and records each allocation', async () => {
  const log = []
  const db = {
    batch: {
      findMany: async ({ where, orderBy }) => {
        assert.deepEqual(where, { productId: 'tomatoes', qty: { gt: 0 }, expires: { gte: kigaliDay() } })
        assert.equal(orderBy[0].expires, 'asc')
        return [{ id: 'first', qty: 2 }, { id: 'second', qty: 5 }]
      },
      updateMany: async ({ where, data }) => {
        assert.equal(where.productId, 'tomatoes')
        assert.equal(where.qty, where.id === 'first' ? 2 : 5)
        assert.equal(data.qty.increment, where.id === 'first' ? -2 : -1)
        return { count: 1 }
      },
    },
    stockMovement: { create: async ({ data }) => log.push(data) },
  }
  const parts = await takeStock(db, 'tomatoes', 3, 'Order TF-1')
  assert.deepEqual(parts, [
    { productId: 'tomatoes', batch: 'first', qty: 2 },
    { productId: 'tomatoes', batch: 'second', qty: 1 },
  ])
  assert.deepEqual(log.map(m => [m.batch, m.qty, m.reason]), [
    ['first', -2, 'Order TF-1'],
    ['second', -1, 'Order TF-1'],
  ])
})

test('a stale batch or insufficient inventory aborts approval with a conflict', async () => {
  const db = { batch: { updateMany: async () => ({ count: 0 }) } }
  await assert.rejects(takeStock(db, 'item', 2, 'Order', [{ id: 'old', qty: 2 }]), { status: 409 })
  await assert.rejects(takeStock(db, 'item', 2, 'Order', []), { status: 409 })
})

test('the payment screen flags sample values until every merchant destination is configured', async () => {
  const settings = row => storeSettings({ storeSettings: { findUnique: async () => row } })
  const initial = await settings(null)
  assert.equal(initial.configured, false)
  assert.equal((await settings({ ...initial, airtelCode: '*100*01#' })).configured, false)
  const data = { ...initial, airtelCode: '*100*01#', mtnCode: '*100*02#', bkAccount: 'test-account' }
  assert.equal((await settings(settingsSchema.parse(data))).configured, true)
  assert.equal(settingsSchema.safeParse({ ...data, mtnCode: 'incomplete' }).success, false)
})
