// Run explicitly with npm run test:api. All writes use one rollback-only transaction.
// The application is imported only after disabling its independent database connection.
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { Writable } from 'node:stream'
import assert from 'node:assert/strict'
import Parser from '@apidevtools/swagger-parser'
import Ajv from 'ajv-draft-04'
import addFormats from 'ajv-formats'
import bcrypt from 'bcryptjs'
import { editValues } from '../src/docs/editor.js'
import { databaseOptions } from '../src/lib/databaseOptions.js'

if (!process.env.DATABASE_URL) throw Error('Set DATABASE_URL for the database to verify.')
const db = new PrismaClient(databaseOptions())
const random = () => randomBytes(8).toString('hex')
const prefix = 'api' + random()
const password = random() + 'A1!'
const passwordHash = await bcrypt.hash(password, 10)
Object.assign(process.env, {
  NODE_ENV: 'test',
  JWT_SECRET: random() + random(),
  JWT_EXPIRES_IN: '1h',
  DATABASE_URL: 'postgresql://disabled:disabled@127.0.0.1:1/disabled',
  CLOUDINARY_CLOUD_NAME: '',
  CLOUDINARY_API_KEY: '',
  CLOUDINARY_API_SECRET: '',
  CLOUDINARY_URL: '',
})
const { app } = await import('../src/app.js')
const { prisma } = await import('../src/lib/prisma.js')
const { getCloudinary } = await import('../src/lib/cloudinary.js')
const cloudinary = await getCloudinary()
const { kigaliDay } = await import('../src/lib/store.js')

// Exercise multipart parsing and the SDK boundary without publishing any images.
const file = { secure_url: 'https://example.com/check.png', public_id: 'test/image' }
cloudinary.uploader.upload_stream = (_options, done) =>
  new Writable({
    write(chunk, _encoding, cb) {
      assert.ok(chunk.length)
      cb()
    },
    final(cb) {
      done(null, file)
      cb()
    },
  })
cloudinary.uploader.upload = async () => file
cloudinary.uploader.destroy = async () => ({ result: 'ok' })

const rollback = new Error('Expected rollback')
const server = app.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
const ajv = new Ajv({
  strict: false,
  allErrors: true,
  formats: { binary: true, password: true, int64: true },
})
addFormats(ajv)
const spec = await Parser.dereference(await (await fetch(base + '/api/openapi.json')).json())
const pending = new Map()
for (const [url, methods] of Object.entries(spec.paths))
  for (const [method, op] of Object.entries(methods)) {
    pending.set(op.operationId, { method: method.toUpperCase(), url, op, passed: false })
  }

async function call(operation, { id, query = '', body, token, cookie, status } = {}) {
  const info = pending.get(operation)
  assert.ok(info, operation)
  const { method, url, op } = info
  const headers = {}
  if (token) headers.authorization = 'Bearer ' + token
  if (cookie) headers.cookie = cookie
  const form = body instanceof FormData
  if (body && !form) headers['Content-Type'] = 'application/json'
  const response = await fetch(base + url.replace('{id}', encodeURIComponent(id)) + query, {
    method,
    headers,
    body: form ? body : JSON.stringify(body),
  })
  const expected = status ?? Number(Object.keys(op.responses).find((k) => k.startsWith('2')))
  assert.equal(
    response.status,
    expected,
    operation + ' returned ' + response.status + ' instead of ' + expected,
  )
  const mime = response.headers.get('Content-Type').split(';')[0]
  const shape = op.responses[expected]?.content[mime]?.schema
  assert.ok(shape, 'Undocumented response type for ' + operation)
  let data
  if (mime === 'application/json') {
    data = await response.json()
    const valid = ajv.compile(shape)
    assert.ok(valid(data), operation + ' ' + ajv.errorsText(valid.errors))
    assert.ok(
      !/"(?:passwordHash|guestKey|allocations|photoPublicId)":/.test(JSON.stringify(data)),
      operation + ' leaked a private field',
    )
  } else data = Buffer.from(await response.arrayBuffer())
  if (response.ok) info.passed = true
  if (Buffer.isBuffer(data)) return { bytes: data }
  return { ...data, cookie: response.headers.get('set-cookie')?.split(';')[0] }
}
const requestExample = (operation) =>
  structuredClone(pending.get(operation).op.requestBody.content['application/json'].example)
async function exercise(tx) {
  for (const model of [
    'user',
    'product',
    'batch',
    'stockMovement',
    'category',
    'supplier',
    'order',
    'payment',
    'storeSettings',
    'address',
    'receipt',
  ]) {
    const delegate = tx[model]
    prisma[model] = delegate
    assert.ok(delegate && delegate === prisma[model])
  }
  prisma.$queryRaw = tx.$queryRaw.bind(tx)
  prisma.$transaction = (work) => work(tx)
  await call('checkHealth')
  const info = { name: 'API Check', phone: '0788000000' }
  await tx.user.create({ data: { ...info, username: prefix, role: 'ADMIN', passwordHash } })
  const admin = await call('signIn', { body: { username: prefix, password } })
  const adminCall = (name, params = {}) => call(name, { ...params, token: admin.token })
  const signup = { ...info, username: prefix + 'c', password, email: prefix + '@example.com' }
  const customer = await call('signUp', { body: signup })
  const mine = (name, params = {}) => call(name, { ...params, cookie: customer.cookie })
  await call('signUp', { body: signup, status: 409 })
  assert.equal((await mine('getSession')).user.id, customer.user.id)
  await mine('listUsers', { status: 403 })
  await mine('getStaffCatalog', { status: 403 })
  const photo = Buffer.from(requestExample('submitReceipt').receiptImage.split(',')[1], 'base64')
  const form = new FormData()
  form.set('image', new Blob([photo], { type: 'image/png' }), 'test.png')
  const image = await mine('uploadImage', { body: form })
  assert.equal(image.url, file.secure_url)
  await mine('uploadImage', { body: requestExample('uploadImage') })
  const profile = new FormData()
  profile.set('firstName', 'Shopper')
  profile.set('photo', new Blob([photo], { type: 'image/png' }), 'profile.png')
  await mine('updateProfile', { body: profile })
  await mine('changePassword', { body: { currentPassword: password, newPassword: password + 'next' } })
  await call('signIn', { body: { username: signup.username, password }, status: 401 })
  await call('signIn', { body: { username: signup.email, password: password + 'next' } })
  const address = requestExample('createAddress')
  const addressId = (await mine('createAddress', { body: address })).addresses[0].id
  await mine('listAddresses')
  await mine('getAddress', { id: addressId })
  await adminCall('getAddress', { id: addressId, status: 404 })
  await mine('replaceAddress', { id: addressId, body: { ...address, address: 'KG 4 Ave' } })
  await mine('deleteAddress', { id: addressId })
  await adminCall('listUsers')
  const staff = await adminCall('createUser', {
    body: { ...info, username: prefix + 'staff', password, role: 'CLERK' },
  })
  const staffId = staff.user.id
  const savedUser = (await adminCall('getUser', { id: staffId })).user
  const draft = editValues(savedUser, spec.components.schemas.UpdateUser.properties)
  const edited = await adminCall('updateUser', {
    id: staffId,
    body: {
      ...draft,
      name: 'Stock clerk',
      emergencyName: 'Test Contact',
      relationship: 'Sibling',
      emergencyPhone: info.phone,
    },
  })
  assert.equal(edited.user.firstName, 'Stock')
  assert.equal(edited.user.emergencyPhone, info.phone)
  assert.equal((await adminCall('getUser', { id: staffId })).user.emergencyName, 'Test Contact')
  const renamed = await adminCall('updateUser', {
    id: staffId,
    body: {
      ...editValues(edited.user, spec.components.schemas.UpdateUser.properties),
      firstName: 'Senior',
    },
  })
  assert.equal(renamed.user.name, 'Senior clerk')
  const clerk = await call('signIn', { body: { username: prefix + 'staff', password } })
  await call('listUsers', { token: clerk.token, status: 403 })
  await call('getStaffCatalog', { token: clerk.token })
  await adminCall('deleteUser', { id: staffId })
  await mine('signOut')
  console.log('Session, access levels, profile, addresses, accounts and upload handlers passed.')
  const settings = requestExample('replaceSettings')
  await adminCall('replaceSettings', { body: settings })
  assert.equal((await call('getSettings')).settings.fee, settings.fee)
  const category = (await adminCall('createCategory', { body: { name: prefix, title: 'Check group' } }))
    .category.id
  const supplier = (
    await adminCall('createSupplier', { body: { ...info, name: prefix, district: 'Gasabo' } })
  ).supplier.id
  const changed = await adminCall('updateCategory', { id: category, body: { title: 'Updated group' } })
  assert.equal(changed.category.name, prefix)
  assert.equal(changed.category.title, 'Updated group')
  await adminCall('updateSupplier', { id: supplier, body: { notes: 'Test only' } })
  const privateSupplier = (await adminCall('getStaffSupplier', { id: supplier })).supplier
  assert.equal(privateSupplier.phone, info.phone)
  assert.equal(privateSupplier.notes, 'Test only')
  await mine('getStaffSupplier', { id: supplier, status: 403 })
  await call('listCategories')
  await call('getCategory', { id: category })
  await call('listSuppliers')
  assert.ok(!('phone' in (await call('getSupplier', { id: supplier })).supplier))
  const product = {
    ...requestExample('createProduct'),
    category,
    supplier,
    sku: prefix,
    name: prefix,
    stock: 0,
  }
  const productId = (await adminCall('createProduct', { body: product })).product.id
  await adminCall('updateProduct', { id: productId, body: { price: 1000 } })
  const batch = prefix + 'lot'
  const movement = {
    product: productId,
    batch,
    reason: 'Received',
    qty: 6,
    dates: { received: kigaliDay(), expires: kigaliDay(5) },
  }
  await adminCall('recordStock', { body: movement })
  await adminCall('recordStock', {
    body: { product: productId, batch, reason: 'Adjustment', qty: -1, expected: 6 },
  })
  const stock = async () =>
    (await adminCall('getStock', { query: '?product=' + productId })).batches[0].qty
  assert.equal(await stock(), 5)
  const catalog = await call('getCatalog')
  const staffCatalog = await adminCall('getStaffCatalog')
  assert.equal(catalog.settings.fee, settings.fee)
  assert.equal(catalog.categories.find((c) => c.id === category).title, 'Updated group')
  assert.ok(!('phone' in catalog.suppliers.find((s) => s.id === supplier)))
  assert.equal(staffCatalog.suppliers.find((s) => s.id === supplier).phone, info.phone)
  assert.equal(staffCatalog.products.find((p) => p.id === productId).cost, product.cost)
  assert.equal(staffCatalog.batches.find((b) => b.id === batch).qty, 5)
  assert.equal(staffCatalog.movements.filter((m) => m.batch === batch).length, 2)
  const compact = await adminCall('getStaffCatalog', { query: '?movements=false' })
  assert.deepEqual(compact.movements, [])
  assert.deepEqual(compact.batches, staffCatalog.batches)
  await adminCall('getStaffCatalog', { query: '?movements=wrong', status: 400 })
  const filtered = await call('listProducts', {
    query: '?q=' + prefix + '&inStock=true&category=' + category + '&supplier=' + supplier,
  })
  assert.equal(filtered.products.length, 1)
  const listed = (await call('getProduct', { id: productId })).product
  assert.deepEqual(catalog.products.find((p) => p.id === productId), listed)
  assert.equal(listed.stock, 5)
  assert.ok(!('cost' in listed))
  const staffListed = (await adminCall('listAllProducts', { query: '?q=' + prefix })).products
  assert.equal(staffListed.length, 1)
  assert.equal(staffListed[0].id, productId)
  assert.equal((await adminCall('getStaffProduct', { id: productId })).product.stock, 5)
  await mine('deleteProduct', { id: productId, status: 403 })
  await adminCall('bulkProducts', { body: { ids: [productId], action: 'delete' }, status: 409 })
  const empty = (await adminCall('createProduct', { body: { ...product, sku: prefix + 'b' } })).product
    .id
  await adminCall('bulkProducts', { body: { ids: [empty], action: 'archive' } })
  await call('getProduct', { id: empty, status: 404 })
  assert.equal((await adminCall('deleteProduct', { id: empty })).id, empty)
  await adminCall('deleteProduct', { id: empty, status: 404 })
  console.log('Settings, product, category, supplier and inventory operations passed.')
  const checkout = {
    ...address,
    ...info,
    email: signup.email,
    phone: info.phone,
    method: 'Airtel Money',
    cart: [{ id: productId, qty: 2 }],
    total: 3500,
    delivery: 'Delivery',
    time: 'Next available',
  }
  await call('placeOrder', { body: { ...checkout, total: 1 }, status: 409 })
  const guest = await call('placeOrder', { body: checkout })
  const id = guest.order.id
  const cookie = guest.cookie
  assert.equal((await call('trackOrder', { id })).order.trackingOnly, true)
  assert.equal((await call('trackOrder', { id, cookie })).order.name, info.name)
  const proof = requestExample('submitReceipt')
  await call('submitReceipt', { id, body: proof, status: 403 })
  await call('submitReceipt', { id, cookie, body: proof })
  const hasAlert = async () =>
    (await adminCall('listStaffNotifications')).notifications.some((row) => row.id === id)
  assert.equal(await hasAlert(), true)
  await mine('listStaffNotifications', { status: 403 })
  await call('readReceipt', { id, status: 403 })
  assert.deepEqual((await adminCall('readReceipt', { id })).bytes, photo)
  await adminCall('listStaffOrders')
  const change = (ref, body, status) => adminCall('manageOrder', { id: ref, body, status })
  await change(id, { action: 'payment', status: 'Failed' })
  await call('submitReceipt', { id, cookie, body: proof })
  await change(id, { action: 'approve' })
  assert.equal(await hasAlert(), false)
  await change(id, { action: 'approve' }, 409)
  const dispatch = { action: 'dispatch', motoNumber: 'RA 123 B', riderPhone: info.phone }
  await change(id, dispatch)
  await call('confirmDelivery', { id, cookie, body: { delivered: false } })
  assert.equal(await hasAlert(), true)
  await change(id, dispatch)
  assert.equal(
    (await call('confirmDelivery', { id, cookie, body: { delivered: true } })).order.status,
    'Delivered',
  )
  assert.equal(await stock(), 3)
  const refreshed = await call('getCatalog')
  assert.equal(refreshed.products.find((p) => p.id === productId).stock, 3)
  assert.equal(refreshed.sales[productId], 2)
  const stocked = (
    await adminCall('createProduct', {
      body: { ...product, sku: prefix + 'c', stock: 4 },
    })
  ).product.id
  const pickup = {
    ...checkout,
    cart: [...checkout.cart, { id: stocked, qty: 1 }],
    delivery: 'Pickup',
    total: 3000,
  }
  const registered = await call('placeOrder', { body: pickup, token: customer.token })
  const ref = registered.order.id
  await call('listMyOrders', { token: customer.token })
  await call('submitReceipt', { id: ref, token: customer.token, body: proof })
  await change(ref, { action: 'approve' })
  const history = await adminCall('getStock', { query: '?product=' + stocked })
  assert.equal(history.batches[0].qty, 3)
  assert.equal(history.movements.length, 2)
  const deleted = await adminCall('deleteProduct', { id: stocked })
  assert.equal(deleted.ok, true)
  assert.equal(deleted.id, stocked)
  await adminCall('getStaffProduct', { id: stocked, status: 404 })
  await call('getProduct', { id: stocked, status: 404 })
  const inventory = await adminCall('getStock', { query: '?product=' + stocked })
  assert.deepEqual(inventory.batches, [])
  assert.deepEqual(inventory.movements, [])
  const savedOrder = (await adminCall('trackOrder', { id: ref })).order
  assert.equal(savedOrder.items.find((item) => item.id === stocked).qty, 1)
  await change(ref, { action: 'progress', status: 'Cancelled' })
  await change(ref, { action: 'payment', status: 'Refunded' })
  assert.equal(await stock(), 3)
  await adminCall('deleteCategory', { id: category })
  await adminCall('deleteSupplier', { id: supplier })
  console.log(
    'Price checks, guest and account orders, proof privacy, delivery, cancellation and refunds passed.',
  )
  assert.deepEqual(
    [...pending.entries()].filter(([, v]) => !v.passed).map(([k]) => k),
    [],
  )
  throw rollback
}
try {
  await db.$transaction(exercise, { timeout: 300000, maxWait: 20000 })
} catch (err) {
  if (err !== rollback) throw err
  assert.equal(await db.user.count({ where: { username: prefix } }), 0)
  console.log('Verified ' + pending.size + ' operations. Database rollback confirmed.')
} finally {
  server.close()
  await db.$disconnect()
  await prisma.$disconnect()
}
