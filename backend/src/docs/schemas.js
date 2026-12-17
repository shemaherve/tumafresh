import { zodToJsonSchema } from 'zod-to-json-schema'
import * as accounts from '../validation/accounts.js'
import * as catalog from '../validation/catalog.js'
import * as orders from '../validation/orders.js'
import { settingsSchema } from '../lib/store.js'

export const ref = (name) => ({ $ref: '#/components/schemas/' + name })
export const list = (items) => ({ type: 'array', items })
export const string = (example) => ({ type: 'string', example })
const integer = (example) => ({ type: 'integer', example })
const boolean = (example) => ({ type: 'boolean', example })
const nullable = (field) => ({ ...field, nullable: true, example: null })
const choice = (values, example = values[0]) => ({ type: 'string', enum: values, example })
export const object = (properties, optional = []) => ({
  type: 'object',
  properties,
  required: Object.keys(properties).filter((name) => !optional.includes(name)),
})
export function input(schema) {
  const result = zodToJsonSchema(schema, { target: 'openApi3', $refStrategy: 'none' })
  for (const [name, field] of Object.entries(result.properties || {})) {
    if (/password/i.test(name)) Object.assign(field, { format: 'password', writeOnly: true })
    if (field.format === 'date') field.description = 'Calendar date in Kigali (YYYY-MM-DD).'
  }
  return result
}
const patch = (schema) => {
  const result = input(schema.partial())
  for (const field of Object.values(result.properties)) delete field.default
  return { ...result, minProperties: 1 }
}
const variant = (schema) => ({ oneOf: input(schema).anyOf })
const file = { type: 'string', format: 'binary', description: 'JPEG, PNG or WebP up to 8 MiB.' }
const folder = choice(
  [
    'tumafresh/profiles',
    'tumafresh/products',
    'tumafresh/categories',
    'tumafresh/receipts',
    'tumafresh/uploads',
  ],
  'tumafresh/products',
)
const exampleTime = '2026-06-01T08:30:00.000Z'
const timestamp = { type: 'string', format: 'date-time', example: exampleTime }
const timestamps = { createdAt: timestamp, updatedAt: timestamp }
const date = { type: 'string', format: 'date', example: '2026-06-01' }
const id = string('user_example')
const phone = string('0788000000')
const identity = { name: string('Aline Example'), email: string('aline@example.com'), phone }
const place = {
  province: string('Kigali City'),
  district: string('Gasabo'),
  sector: string('Remera'),
  cell: { ...string('Nyabisindu'), nullable: true },
  village: { ...string('Kinunga'), nullable: true },
  address: string('KG 2 Ave'),
}
const category = string('CA-EXAMPLE')
const product = string('P-EXAMPLE')
const supplier = string('SUP-EXAMPLE')
const order = string('TF-EXAMPLE')
const method = choice(orders.method.options)
const delivery = choice(['Delivery', 'Pickup'])
const status = choice([
  'Pending',
  'Order confirmed',
  'Packing',
  'Ready for dispatch',
  'Out for delivery',
  'Not delivered',
  'Delivered',
  'Cancelled',
])
const item = {
  id: product,
  name: string('Fresh carrots'),
  category,
  unit: string('kg'),
  price: integer(1000),
}
const publicProduct = {
  ...item,
  sku: string('CARROT-01'),
  supplier,
  previous: integer(1200),
  origin: string('Musanze'),
  description: string('Fresh, washed carrots.'),
  storage: string('Keep refrigerated.'),
  images: list(string('/images/4.webp')),
  active: boolean(true),
  rating: { type: 'number', nullable: true, example: 4.8 },
  popularity: integer(0),
  seasonal: boolean(false),
  createdAt: timestamp,
}
const contact = {
  id: supplier,
  name: string('Example cooperative'),
  location: string('Musanze'),
  district: { ...string('Musanze'), nullable: true },
  province: { ...string('Northern'), nullable: true },
}
const catalogFields = {
  categories: list(ref('Category')),
  settings: ref('StoreSettings'),
  sales: {
    type: 'object',
    additionalProperties: { type: 'integer' },
    description: 'Units delivered by product ID.',
    example: { 'P-EXAMPLE': 2 },
  },
}
const tracking = { id: order, status, delivery, motoNumber: nullable(string('RA 123 B')) }
const orderList = { orders: list(ref('Order')), transactions: list(ref('Payment')) }
const user = object({
  id,
  ...identity,
  firstName: string('Aline'),
  lastName: string('Example'),
  username: string('aline.example'),
  country: string('Rwanda'),
  photo: string(''),
  role: choice(accounts.roleSchema.options),
  adminRoleId: nullable(string('manager')),
  isAdmin: { ...boolean(false), description: 'True for both ADMIN and CLERK.' },
  emergencyName: string(''),
  relationship: string(''),
  emergencyPhone: string(''),
  addresses: list(ref('Address')),
  createdAt: timestamp,
})
const productInput = input(catalog.productSchema)
delete productInput.properties.expectedStock
productInput.properties.images.description =
  'At least one image path, HTTPS URL or base64 image data URL.'
productInput.properties.stock.description = 'Opening quantity. Omit or set to zero for an empty product.'
const productPatch = patch(catalog.productSchema)
productPatch.properties.stock.description = 'Target number of usable units after the adjustment.'
productPatch.properties.expectedStock.description =
  'Last known quantity. A concurrent change returns 409.'
const movementInput = input(catalog.stockSchema)
movementInput.properties.qty.description =
  'Nonzero change in whole units. Positive for stock in and negative for stock out.'
movementInput.properties.dates.description =
  'Include only when creating a new batch. A new batch requires positive stock.'
movementInput.properties.expected.description =
  'Last known batch quantity for optimistic concurrency checks.'

export const schemas = {
  Error: object({ message: string('Check the submitted fields.'), field: string('phone') }, ['field']),
  Health: object({ ok: boolean(true), database: string('connected') }),
  Success: object({ ok: boolean(true) }),
  Deleted: object({ ok: boolean(true), id: string('P-EXAMPLE') }),
  SignUp: input(accounts.signUpSchema),
  SignIn: input(accounts.signInSchema),
  ProfileUpdate: input(accounts.profileSchema),
  PasswordChange: input(accounts.passwordChangeSchema),
  CreateUser: input(accounts.createUserSchema),
  UpdateUser: input(accounts.updateUserSchema),
  AddressInput: input(accounts.addressSchema),
  Address: object({ id: string('address_example'), userId: id, ...place, ...timestamps }),
  Addresses: object({ addresses: list(ref('Address')) }),
  User: user,
  Session: object({
    user: ref('User'),
    token: { ...string('example.jwt.token'), description: 'Send the returned token as a Bearer token.' },
  }),
  CurrentUser: object({ user: { ...user, nullable: true } }),
  UserResult: object({ user: ref('User') }),
  Users: object({ users: list(ref('User')) }),
  PhotoUpload: object({ image: file, folder }, ['folder']),
  DataUpload: object(
    { dataUrl: { type: 'string', pattern: '^data:image/(png|jpeg|webp);base64,' }, folder },
    ['folder'],
  ),
  UploadedImage: object({
    url: string('https://example.com/photo.webp'),
    publicId: string('tumafresh/profiles/example'),
  }),
  CategoryInput: input(catalog.categorySchema),
  CategoryPatch: patch(catalog.categorySchema),
  Category: object({
    id: category,
    name: string('Vegetables'),
    title: string('Fresh vegetables'),
    color: string('#eef6df'),
    image: string('/images/vegetables.webp'),
    ...timestamps,
  }),
  SupplierInput: input(catalog.supplierSchema),
  SupplierPatch: patch(catalog.supplierSchema),
  PublicSupplier: object(contact),
  Supplier: object({
    ...contact,
    phone,
    ...Object.fromEntries(
      ['sector', 'cell', 'village', 'address', 'notes'].map((k) => [k, nullable(string(''))]),
    ),
    ...timestamps,
  }),
  ProductInput: productInput,
  ProductPatch: productPatch,
  BulkProducts: input(catalog.bulkSchema),
  Product: object(
    {
      ...publicProduct,
      stock: { ...integer(15), description: 'Units remaining in unexpired batches.' },
    },
    ['previous'],
  ),
  StaffProduct: object({ ...publicProduct, cost: integer(600), minimum: integer(5) }, ['previous']),
  AdminProduct: object(
    {
      ...publicProduct,
      cost: integer(600),
      minimum: integer(5),
      stock: { ...integer(15), description: 'Units remaining in unexpired batches.' },
    },
    ['previous'],
  ),
  ProductCreated: object({
    product: ref('StaffProduct'),
    batch: ref('BatchOrNull'),
    movement: ref('MovementOrNull'),
  }),
  Catalog: object({
    ...catalogFields,
    products: list(ref('Product')),
    suppliers: list(ref('PublicSupplier')),
    batches: { type: 'array', maxItems: 0, items: { type: 'object' }, example: [] },
    movements: { type: 'array', maxItems: 0, items: { type: 'object' }, example: [] },
  }),
  StaffCatalog: object({
    ...catalogFields,
    products: list(ref('StaffProduct')),
    suppliers: list(ref('Supplier')),
    batches: list(ref('Batch')),
    movements: list(ref('Movement')),
    sales: { type: 'object', example: {} },
  }),
  SettingsInput: input(settingsSchema),
  StoreSettings: object(
    {
      id: string('store'),
      fee: integer(1500),
      threshold: integer(25000),
      pickup: string('KG 17 Ave, Remera, Kigali'),
      merchantName: string('TumaFresh'),
      airtelCode: string('*500*1*1*0000000000#'),
      mtnCode: string('*182*8*1*000000#'),
      bkCode: string('*334#'),
      bkAccount: string('00000-00000000-00'),
      configured: boolean(false),
    },
    ['id'],
  ),
  StockInput: movementInput,
  Batch: object({
    id: string('LOT-EXAMPLE'),
    product,
    qty: integer(15),
    received: date,
    expires: { ...date, example: '2026-06-08' },
  }),
  Movement: object({
    id: string('MOV-EXAMPLE'),
    product,
    batch: string('LOT-EXAMPLE'),
    qty: integer(15),
    reason: string('Received'),
    date,
  }),
  Inventory: object({ batches: list(ref('Batch')), movements: list(ref('Movement')) }),
  Checkout: variant(orders.orderInput),
  ReceiptInput: input(orders.paymentInput),
  OrderUpdate: variant(orders.orderChange),
  DeliveryFeedback: input(orders.deliveryInput),
  OrderItem: object({ ...item, category: { ...category, nullable: true }, qty: integer(2) }),
  Tracking: object({ order: object({ ...tracking, trackingOnly: boolean(true) }) }),
  Order: object(
    {
      ...tracking,
      ...identity,
      ...place,
      customer: { ...id, nullable: true },
      method,
      receiptImage: string(''),
      riderPhone: nullable(phone),
      time: string('Next available'),
      instructions: string(''),
      items: list(ref('OrderItem')),
      subtotal: integer(2000),
      discount: integer(0),
      fee: integer(1500),
      total: integer(3500),
      date,
      ...timestamps,
    },
    ['province', 'district', 'sector', 'cell', 'village'],
  ),
  Payment: object({
    id: string('TX-EXAMPLE'),
    orderId: order,
    order,
    method,
    status: choice(['Pending', 'Successful', 'Failed', 'Refunded']),
    payerPhone: nullable(phone),
    submittedAt: nullable(timestamp),
    approvedAt: nullable(timestamp),
    updatedAt: timestamp,
    receiptImage: string(''),
  }),
  OrderResult: object({ order: ref('Order'), transaction: ref('Payment') }),
  OrderHistory: object(orderList),
  StaffNotification: object({ id: order, message: string('Payment submitted by Aline Example') }),
  StaffOrders: object({ ...orderList, customers: list(object({ id, name: identity.name })) }),
}
for (const name of ['Batch', 'Movement']) schemas[name + 'OrNull'] = { ...schemas[name], nullable: true }
for (const name of ['SignUp', 'ProfileUpdate', 'CreateUser', 'UpdateUser']) {
  const base = schemas[name]
  const properties = { ...base.properties, photo: file }
  delete properties.photoDataUrl
  schemas[name + 'Form'] = { ...base, properties }
}
schemas.ProductInputForm = {
  ...schemas.ProductInput,
  required: (schemas.ProductInput.required || []).filter((k) => k !== 'images'),
  properties: {
    ...schemas.ProductInput.properties,
    image: {
      ...file,
      description: 'Upload a product picture directly to Cloudinary (JPG, PNG, or WebP).',
    },
    images: {
      type: 'array',
      items: file,
      description: 'Or upload multiple product pictures (JPG, PNG, or WebP).',
    },
  },
}
schemas.ProductPatchForm = {
  ...schemas.ProductPatch,
  properties: {
    ...schemas.ProductPatch.properties,
    image: {
      ...file,
      description: 'Upload a replacement product picture directly to Cloudinary (JPG, PNG, or WebP).',
    },
    images: {
      type: 'array',
      items: file,
      description: 'Or upload multiple replacement product pictures (JPG, PNG, or WebP).',
    },
  },
}
schemas.CategoryInputForm = {
  ...schemas.CategoryInput,
  properties: { ...schemas.CategoryInput.properties, image: file },
}
schemas.CategoryPatchForm = {
  ...schemas.CategoryPatch,
  properties: { ...schemas.CategoryPatch.properties, image: file },
}
schemas.ReceiptInputForm = {
  ...schemas.ReceiptInput,
  properties: { ...schemas.ReceiptInput.properties, receiptImage: file },
}

// Build response examples from the component examples without reading any customer records.
export function sample(schema) {
  if (schema.$ref) return sample(schemas[schema.$ref.split('/').pop()])
  if (Object.hasOwn(schema, 'example')) return schema.example
  if (schema.type === 'array') return [sample(schema.items)]
  if (schema.type === 'object')
    return Object.fromEntries(Object.entries(schema.properties).map(([k, v]) => [k, sample(v)]))
  throw Error('Missing response example for ' + JSON.stringify(schema))
}
