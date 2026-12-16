import test from 'node:test'
import assert from 'node:assert/strict'
import { addressDefaults, locationOptions } from '../src/services/locations.js'
import { formatAddress } from '../src/utils/format.js'

test('each location is scoped to its parent', () => {
  const address = addressDefaults(null, 'Gasabo')
  assert.equal(address.province, 'Kigali City')
  assert.deepEqual(locationOptions(address).cell, [])
  const remera = { ...address, sector: 'Remera', cell: 'Nyabisindu' }
  assert.ok(locationOptions(remera).village.includes('Kinunga'))
  assert.deepEqual(locationOptions({ ...remera, province: 'Northern' }).sector, [])
  assert.deepEqual(locationOptions({ ...remera, district: 'Kicukiro' }).cell, [])
  assert.deepEqual(
    locationOptions({ ...remera, cell: 'Nyarutarama' }).village.includes('Kinunga'),
    false,
  )
})

test('legacy saved addresses resolve against the dataset and omit missing details on receipts', () => {
  const saved = addressDefaults({ district: 'Huye', sector: 'tumba ', address: 'House 4' })
  assert.equal(saved.province, 'Southern')
  assert.equal(saved.cell, '')
  assert.equal(saved.village, '')
  assert.equal(formatAddress(saved), 'House 4, Tumba, Huye, Southern')
  assert.equal(addressDefaults({ ...saved, sector: 'Remera' }).sector, '')
})
