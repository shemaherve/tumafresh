import { ref, list, object, input, sample, schemas } from './schemas.js'
import { editors } from './editor.js'
import { productFilters, adminProductFilters, stockFilters, catalogFilters } from '../validation/catalog.js'

const groups = {
  System: 'Check database connectivity.',
  Authentication: 'Register, sign in and manage your own account.',
  Addresses: 'Manage saved delivery addresses for the signed-in account.',
  Catalog: 'Browse the storefront and load the staff catalog.',
  Products: 'Search groceries and maintain prices, images and availability.',
  Categories: 'Organize the storefront into product groups.',
  Suppliers: 'Browse suppliers and maintain their contact details.',
  Inventory: 'Receive stock, record losses and review batch history.',
  Orders: 'Place an order, view history or track a delivery.',
  Payments: 'Submit a payment screenshot or read a private receipt.',
  Fulfillment: 'Approve payments, assign a moto and confirm delivery.',
  Users: 'Manage customer, clerk and administrator accounts.',
  Settings: 'Read delivery terms and configure merchant details.',
  Uploads: 'Upload store and profile images to Cloudinary.',
}
const bearer = { bearerAuth: [] },
  session = { sessionCookie: [] },
  guest = { checkoutCookie: [] }
const signed = [bearer, session]
const roles = {
  public: [[], 'Public.'],
  optional: [[...signed, {}], 'Optional sign-in.'],
  account: [signed, 'Sign-in required.'],
  staff: [signed, 'Staff only (ADMIN or CLERK).'],
  admin: [signed, 'Administrator only (ADMIN).'],
  tracking: [
    [...signed, guest, {}],
    'Public tracking. The owner, original guest browser and staff can see full details.',
  ],
  owner: [[...signed, guest], 'Order owner or original guest browser only.'],
  proof: [[...signed, guest], 'Order owner, original guest browser or staff only.'],
}
const failures = {
  400: ['Invalid input or a disallowed action.', 'A required field is missing or invalid.'],
  401: [
    'Missing, expired or invalid credentials. A missing session returns a Bearer challenge in WWW-Authenticate. An invalid session also includes error="invalid_token".',
    'Authentication required.',
  ],
  403: ['The session does not grant access to this resource.', 'Access denied.'],
  404: ['No accessible record matches this identifier.', 'Record not found.'],
  409: [
    'A duplicate, changed record or incompatible state prevents the operation.',
    'The record changed. Refresh and try again.',
  ],
  413: ['Payload exceeds the upload or request size limit.', 'Image must be 8 MB or smaller.'],
  500: [
    'The server could not complete the operation.',
    'The store is temporarily unavailable. Please retry.',
  ],
}
const json = (schema, example) => ({ schema, example })
const examples = (values) =>
  Object.fromEntries(Object.entries(values).map(([key, value]) => [key, { value }]))
const body = (name, example, { variants, form = false } = {}) => ({
  required: true,
  content: {
    'application/json': variants
      ? { schema: ref(name), examples: examples(variants) }
      : json(ref(name), example),
    ...(form ? { 'multipart/form-data': { schema: ref(name + 'Form'), example } } : {}),
  },
})
const wrap = (key, name) => object({ [key]: ref(name) })
const collection = (key, name) => object({ [key]: list(ref(name)) })
const query = (schema, descriptions) =>
  Object.entries(input(schema).properties).map(([name, field]) => ({
    name,
    in: 'query',
    description: descriptions[name],
    schema: field,
  }))
const paths = {}
function route(tag, method, path, operationId, summary, options = {}) {
  const {
    role = 'public',
    note = '',
    status = 200,
    result = 'Success',
    params = [],
    request,
    errors = [],
    response,
    content,
    success = 'Request completed.',
  } = options
  const [security, access] = roles[role]
  const schema = typeof result === 'string' ? ref(result) : result
  const parameters = [...params]
  if (path.includes('{id}'))
    parameters.unshift({
      name: 'id',
      in: 'path',
      required: true,
      description: editors[operationId]
        ? 'Enter the ' + editors[operationId].resource + ' ID to load its current values for editing.'
        : options.id || 'Identifier returned by the list or create operation.',
      schema: { type: 'string', minLength: 1 },
    })
  const responses = {
    [status]: {
      description: success,
      content: content || { 'application/json': json(schema, response ?? sample(schema)) },
      ...(options.headers && { headers: options.headers }),
    },
  }
  const codes = new Set([500, ...errors])
  if (request) {
    codes.add(400)
    codes.add(413)
  }
  if (security.length) codes.add(401)
  if (['admin', 'staff', 'owner', 'proof'].includes(role)) codes.add(403)
  if (path.includes('{id}')) codes.add(404)
  for (const code of codes) responses[code] = { $ref: '#/components/responses/Status' + code }
  const url = '/api' + path
  paths[url] ??= {}
  paths[url][method] = {
    tags: [tag],
    summary,
    operationId,
    description: [access, note].filter(Boolean).join(' '),
    security,
    parameters,
    ...(request && { requestBody: request }),
    responses,
  }
}

const account = {
  name: 'Aline Example',
  username: 'aline.example',
  email: 'aline@example.com',
  phone: '0788000000',
  country: 'Rwanda',
}
const credentials = { username: account.username, password: 'replace-with-your-password' }
const signup = { ...account, ...credentials }
const address = {
  province: 'Kigali City',
  district: 'Gasabo',
  sector: 'Remera',
  cell: 'Nyabisindu',
  village: 'Kinunga',
  address: 'KG 2 Ave',
}
const sessionHeader = {
  'Set-Cookie': { description: 'HttpOnly tumafresh_token session cookie.', schema: { type: 'string' } },
}
const photo =
  'Use JSON for text fields or multipart/form-data for a photo. Files must be JPEG, PNG or WebP up to 8 MiB.'
const id = 'Use the order reference returned by POST /api/orders.'
const product = {
  name: 'Fresh carrots',
  sku: 'CARROT-01',
  price: 1000,
  cost: 600,
  previous: 1200,
  minimum: 5,
  unit: 'kg',
  origin: 'Musanze',
  description: 'Fresh, washed carrots.',
  storage: 'Keep refrigerated.',
  images: ['/images/4.webp'],
  active: true,
  stock: 15,
}
const productResult = sample(ref('StaffProduct'))
const savedSettings = sample(ref('StoreSettings'))
const { fee, threshold, pickup, merchantName, airtelCode, mtnCode, bkCode, bkAccount } = savedSettings
const date = (days) => new Date(Date.now() + 7200000 + days * 86400000).toISOString().slice(0, 10)
const tinyPng =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
const method = 'Airtel Money'
const orderInput = {
  name: account.name,
  email: account.email,
  phone: account.phone,
  method,
  time: 'Next available',
  cart: [{ id: 'P-EXAMPLE', qty: 2 }],
}
const checkout = { ...orderInput, ...address, delivery: 'Delivery', total: 3500 }
const paid = (status = 'Pending') => {
  const record = sample(ref('OrderResult'))
  const receiptImage = '/orders/TF-EXAMPLE/receipt?v=1780302600000'
  const now = record.order.createdAt
  Object.assign(record.order, { status, receiptImage })
  if (status === 'Delivered')
    Object.assign(record.order, { motoNumber: 'RA 123 B', riderPhone: '0788000001' })
  Object.assign(
    record.transaction,
    { receiptImage, submittedAt: now, payerPhone: account.phone },
    status === 'Pending' ? {} : { status: 'Successful', approvedAt: now },
  )
  return record
}

route('System', 'get', '/health', 'checkHealth', 'Check API and database health', {
  result: 'Health',
  success: 'The database answered a live query.',
})
route('Authentication', 'post', '/auth/signup', 'signUp', 'Register a customer', {
  success: 'Account created and signed in.',
  status: 201,
  request: body('SignUp', signup, { form: true }),
  result: 'Session',
  headers: sessionHeader,
  errors: [409],
  note:
    'Choose a unique username and replace the example password. Swagger UI applies the returned Bearer token automatically. ' +
    photo,
})
route('Authentication', 'post', '/auth/signin', 'signIn', 'Sign in with username or email', {
  success: 'Signed in successfully.',
  request: body('SignIn', credentials),
  result: 'Session',
  headers: sessionHeader,
  errors: [401],
  note: 'Use the username field for either identifier. The browser receives a session cookie. Swagger UI applies the returned Bearer token automatically. To supply your own token, select **Bearer auth**.',
})
route('Authentication', 'get', '/auth/me', 'getSession', 'Check the current session', {
  success: 'Session checked.',
  role: 'optional',
  result: 'CurrentUser',
  note: 'A guest receives a null user. Invalid credentials return 401.',
})
route('Authentication', 'post', '/auth/signout', 'signOut', 'Clear the session cookie', {
  success: 'Signed out successfully.',
  headers: sessionHeader,
  note: 'TumaFresh Swagger UI also clears its Bearer token. A separately stored JWT remains valid until its expiry.',
})
route('Authentication', 'patch', '/auth/profile', 'updateProfile', 'Update your profile', {
  success: 'Profile updated.',
  role: 'account',
  request: body(
    'ProfileUpdate',
    { firstName: 'Aline', lastName: 'Example', phone: account.phone },
    { form: true },
  ),
  result: 'UserResult',
  errors: [409],
  note: photo + ' Use removePhoto to clear a saved photo.',
})
route('Authentication', 'patch', '/auth/password', 'changePassword', 'Change your password', {
  success: 'Password changed.',
  role: 'account',
  request: body('PasswordChange', {
    currentPassword: 'your-current-password',
    newPassword: 'your-new-password',
  }),
  note: 'Enter the current password and a new password of at least eight characters.',
})
route('Addresses', 'get', '/auth/addresses', 'listAddresses', 'List your saved addresses', {
  success: 'Saved addresses loaded.',
  role: 'account',
  result: 'Addresses',
})
route('Addresses', 'get', '/auth/addresses/{id}', 'getAddress', 'Read a saved address', {
  success: 'Delivery address loaded.',
  role: 'account',
  result: wrap('address', 'Address'),
})
route('Addresses', 'post', '/auth/addresses', 'createAddress', 'Save a delivery address', {
  role: 'account',
  request: body('AddressInput', address),
  result: 'Addresses',
  success: 'Delivery address saved. The response includes the updated address list.',
})
route('Addresses', 'put', '/auth/addresses/{id}', 'replaceAddress', 'Replace a delivery address', {
  success: 'Delivery address updated.',
  role: 'account',
  request: body('AddressInput', address),
  result: 'Addresses',
})
route('Addresses', 'delete', '/auth/addresses/{id}', 'deleteAddress', 'Remove a delivery address', {
  success: 'Delivery address removed.',
  role: 'account',
  result: 'Addresses',
  response: { addresses: [] },
})
route('Catalog', 'get', '/catalog', 'getCatalog', 'Load the storefront catalog', {
  success: 'Storefront catalog loaded.',
  result: 'Catalog',
  note: 'Includes active items, saleable quantities, public supplier details and settings. Public reads may be shared for up to ten seconds.',
})
route('Catalog', 'get', '/admin/catalog', 'getStaffCatalog', 'Load the staff catalog and inventory', {
  success: 'Staff catalog and inventory loaded.',
  role: 'staff',
  result: 'StaffCatalog',
  errors: [400],
  params: query(catalogFilters, {
    movements: 'Defaults to true. Set to false to skip movement history and return an empty movements array.',
  }),
  note: 'Includes archived items, costs, supplier contacts, batches and stock movements. Exclude expired batches when calculating available stock.',
})
route(
  'Products',
  'get',
  '/products',
  'listProducts',
  'View all active products (includes product IDs)',
  {
    success: 'Active products loaded.',
    result: collection('products', 'Product'),
    errors: [400],
    params: query(productFilters, {
      q: 'Search part of a product name.',
      category: 'Filter by category ID.',
      supplier: 'Filter by supplier ID.',
      inStock: 'Use true for saleable products or false for sold-out products.',
    }),
  },
)
route('Products', 'get', '/products/{id}', 'getProduct', 'View active product by product ID', {
  success: 'Product details loaded.',
  result: wrap('product', 'Product'),
})
route(
  'Products',
  'get',
  '/admin/products',
  'listAllProducts',
  'View all products including archived (with product IDs)',
  {
    success: 'Product list loaded.',
    role: 'staff',
    result: collection('products', 'AdminProduct'),
    errors: [400],
    params: query(adminProductFilters, {
      q: 'Search part of a product name or SKU.',
      category: 'Filter by category ID.',
      supplier: 'Filter by supplier ID.',
      inStock: 'Use true for saleable products or false for sold-out products.',
      active: 'Use true for active products or false for archived products.',
    }),
    note: 'Returns all products (active and archived) with each product ID, stock count, cost, and supplier.',
  },
)
route(
  'Products',
  'get',
  '/admin/products/{id}',
  'getStaffProduct',
  'View any product by product ID (including archived)',
  {
    success: 'Product details loaded.',
    role: 'staff',
    result: wrap('product', 'AdminProduct'),
  },
)
route('Products', 'post', '/products', 'createProduct', 'Create a product and optional opening batch', {
  success: 'Product created.',
  role: 'staff',
  status: 201,
  request: body('ProductInput', product, { form: true }),
  result: 'ProductCreated',
  errors: [409],
  note: 'Use a unique SKU and real category and supplier IDs if specified. In multipart/form-data, choose a file in image (or images) to upload straight to Cloudinary. A positive opening stock uses the provided expiry or seven days from today. Zero stock returns null batch and movement.',
})
route('Products', 'patch', '/products/{id}', 'updateProduct', 'Edit product fields or available stock', {
  success: 'Product updated.',
  role: 'staff',
  request: body('ProductPatch', { price: 1050 }, { form: true }),
  result: wrap('product', 'StaffProduct'),
  response: { product: { ...productResult, price: 1050 } },
  errors: [409],
  note: 'Only send changed fields. Supports JSON or multipart/form-data image file upload. For quantity changes use stock as the new total and expectedStock as the last known amount.',
})
route('Products', 'post', '/products/bulk', 'bulkProducts', 'Archive or delete selected products', {
  success: 'Selected products processed.',
  role: 'staff',
  request: body('BulkProducts', { ids: ['P-EXAMPLE'], action: 'archive' }),
  errors: [404, 409],
  note: 'Bulk deletion requires every selected product to have no stock history. Use DELETE /api/products/{id} to permanently delete one product with its history. Archive to keep inventory records.',
})
route('Products', 'delete', '/products/{id}', 'deleteProduct', 'Delete a product by ID', {
  success: 'Product deleted.',
  role: 'staff',
  result: 'Deleted',
  id: 'Product ID from GET /api/admin/products, including archived products.',
  note: 'Enter the product ID only. This permanently deletes the product, all its batches and its stock movements, even if stock remains. Existing orders keep their item details. Archive the product instead to preserve inventory history.',
})
for (const [tag, name, plural, publicName, create, update, recordId] of [
  [
    'Categories',
    'Category',
    'categories',
    'Category',
    {
      name: 'Vegetables',
      title: 'Fresh vegetables',
      color: '#eef6df',
      image: '/images/vegetables.webp',
    },
    { title: 'Seasonal vegetables' },
    'CA-EXAMPLE',
  ],
  [
    'Suppliers',
    'Supplier',
    'suppliers',
    'PublicSupplier',
    { name: 'Example cooperative', phone: account.phone, province: 'Northern', district: 'Musanze' },
    { notes: 'Morning deliveries' },
    'SUP-EXAMPLE',
  ],
]) {
  const key = name.toLowerCase()
  const root = '/' + plural
  const path = root + '/{id}'
  const note =
    key === 'supplier'
      ? 'Staff can read private contact information through GET /api/admin/suppliers/{id}.'
      : ''
  route(tag, 'get', root, 'list' + tag, 'List ' + plural, {
    success: tag + ' loaded.',
    result: collection(plural, publicName),
    note,
  })
  route(tag, 'get', path, 'get' + name, 'Read a ' + key, {
    success: name + ' details loaded.',
    result: wrap(key, publicName),
    note,
  })
  route(tag, 'post', root, 'create' + name, 'Create a ' + key, {
    success: name + ' created.',
    role: 'staff',
    status: 201,
    result: wrap(key, name),
    request: body(name + 'Input', create, { form: key === 'category' }),
    errors: [409],
  })
  route(tag, 'patch', path, 'update' + name, 'Edit a ' + key, {
    success: name + ' updated.',
    role: 'staff',
    result: wrap(key, name),
    request: body(name + 'Patch', update, { form: key === 'category' }),
    response: { [key]: { ...sample(ref(name)), ...update } },
    errors: [409],
  })
  route(tag, 'delete', path, 'delete' + name, 'Delete a ' + key, {
    success: name + ' deleted.',
    role: 'staff',
    result: 'Deleted',
    response: { ok: true, id: recordId },
    note: 'Linked products remain and lose this association.',
  })
}
route(
  'Suppliers',
  'get',
  '/admin/suppliers/{id}',
  'getStaffSupplier',
  'Read supplier contact and location details',
  {
    role: 'staff',
    success: 'Supplier details loaded.',
    result: wrap('supplier', 'Supplier'),
  },
)
route('Inventory', 'get', '/stock', 'getStock', 'Review batches and stock movements', {
  success: 'Stock and movement history loaded.',
  role: 'staff',
  result: 'Inventory',
  params: query(stockFilters, { product: 'Limit both lists to this product ID.' }),
  errors: [400],
})
route('Inventory', 'post', '/stock', 'recordStock', 'Receive stock or adjust an existing batch', {
  success: 'Stock movement recorded.',
  role: 'staff',
  status: 201,
  request: body('StockInput', null, {
    variants: {
      Receive: {
        product: 'P-EXAMPLE',
        batch: 'LOT-EXAMPLE',
        qty: 15,
        reason: 'Received',
        dates: { received: date(0), expires: date(7) },
      },
      'Stock out': {
        product: 'P-EXAMPLE',
        batch: 'LOT-EXAMPLE',
        qty: -1,
        expected: 15,
        reason: 'Damaged',
      },
      Correction: {
        product: 'P-EXAMPLE',
        batch: 'LOT-EXAMPLE',
        qty: 2,
        expected: 14,
        reason: 'Recount',
      },
    },
  }),
  result: wrap('movement', 'Movement'),
  errors: [409],
  note: 'For a new batch, send a unique batch number, positive quantity and dates. Omit dates for existing batches. Expected quantity protects against conflicting updates.',
})
route('Orders', 'post', '/orders', 'placeOrder', 'Check out with delivery or pickup', {
  success: 'Order placed.',
  role: 'optional',
  status: 201,
  result: 'OrderResult',
  errors: [409],
  request: body('Checkout', null, {
    variants: { Delivery: checkout, Pickup: { ...orderInput, delivery: 'Pickup', total: 2000 } },
  }),
  headers: {
    'Set-Cookie': {
      schema: { type: 'string' },
      description:
        'A guest receives the HttpOnly tumafresh_checkout cookie. Keep it for payment and delivery.',
    },
  },
  note: 'Use real product IDs and current prices from GET /api/products. Total is the subtotal plus the delivery fee minus any discount. Pickup is free. FRESH10 discounts the subtotal by 10% rounded to whole RWF. Duplicate IDs, insufficient stock or a stale total return 409.',
})
route('Orders', 'get', '/orders', 'listMyOrders', 'List your orders and payments', {
  success: 'Order history loaded.',
  role: 'account',
  result: 'OrderHistory',
})
route('Orders', 'get', '/orders/{id}', 'trackOrder', 'Track an order by reference', {
  success: 'Order tracking details loaded.',
  role: 'tracking',
  id,
  content: {
    'application/json': {
      schema: { oneOf: [ref('OrderResult'), ref('Tracking')] },
      examples: examples({ Owner: sample(ref('OrderResult')), Public: sample(ref('Tracking')) }),
    },
  },
})
route('Orders', 'get', '/admin/notifications', 'listStaffNotifications', 'List orders needing attention', {
  success: 'Notifications loaded.',
  role: 'staff',
  result: collection('notifications', 'StaffNotification'),
  note: 'Returns the order reference and a short notification for payments awaiting review and missed deliveries.',
})
route(
  'Orders',
  'get',
  '/admin/orders',
  'listStaffOrders',
  'List store orders, transactions and customer names',
  {
    success: 'Store orders loaded.',
    role: 'staff',
    result: 'StaffOrders',
  },
)
route('Payments', 'post', '/orders/{id}/payment', 'submitReceipt', 'Submit payment proof', {
  success: 'Payment proof submitted for review.',
  role: 'owner',
  id,
  result: 'OrderResult',
  response: paid(),
  errors: [409],
  request: body('ReceiptInput', { phone: account.phone, method, receiptImage: tinyPng }, { form: true }),
  note: 'Upload a JPEG, PNG or WebP screenshot via multipart/form-data or send a base64 data URL in JSON. Submission awaits staff verification and does not transfer money. A rejected receipt may be replaced.',
})
route('Payments', 'get', '/orders/{id}/receipt', 'readReceipt', 'View a private receipt image', {
  role: 'proof',
  id,
  success: 'Receipt image loaded. The response must not be cached.',
  params: [
    {
      in: 'query',
      name: 'v',
      schema: { type: 'integer', format: 'int64' },
      description: 'Optional version timestamp in milliseconds from receiptImage.',
    },
  ],
  content: Object.fromEntries(
    ['image/png', 'image/jpeg', 'image/webp'].map((type) => [
      type,
      { schema: { type: 'string', format: 'binary' } },
    ]),
  ),
  note: 'Resolve receiptImage against the API base /api. Returns 404 if no receipt has been submitted.',
})
route(
  'Fulfillment',
  'patch',
  '/admin/orders/{id}',
  'manageOrder',
  'Review payment, progress an order or dispatch a moto',
  {
    success: 'Order updated.',
    role: 'staff',
    id,
    errors: [409],
    result: 'OrderResult',
    response: paid('Order confirmed'),
    request: body('OrderUpdate', null, {
      variants: {
        Approve: { action: 'approve' },
        'Request new receipt': { action: 'payment', status: 'Failed' },
        Pack: { action: 'progress', status: 'Packing' },
        Ready: { action: 'progress', status: 'Ready for dispatch' },
        Dispatch: { action: 'dispatch', motoNumber: 'RA 123 B', riderPhone: '0788000001' },
        'Complete pickup': { action: 'progress', status: 'Delivered' },
        Cancel: { action: 'progress', status: 'Cancelled' },
        'Record refund': { action: 'payment', status: 'Refunded' },
      },
    }),
    note: 'Verify the receipt before approval. Approval records payment and deducts the earliest expiring stock once. Dispatch a confirmed delivery or reassign a missed one. Pickup progresses through packing and ready before staff record collection. Cancellation restores allocated stock. Record a refund only after refunding a cancelled payment with the provider.',
  },
)
route(
  'Fulfillment',
  'post',
  '/orders/{id}/delivery',
  'confirmDelivery',
  'Report a completed or missed delivery',
  {
    success: 'Delivery feedback recorded.',
    role: 'owner',
    id,
    request: body('DeliveryFeedback', null, {
      variants: { Received: { delivered: true }, Missed: { delivered: false } },
    }),
    result: 'OrderResult',
    response: paid('Delivered'),
    errors: [409],
    note: 'Available after dispatch. Report false if the delivery did not arrive so staff can arrange another moto.',
  },
)
route('Users', 'get', '/users', 'listUsers', 'List registered users', {
  success: 'User accounts loaded.',
  role: 'admin',
  result: 'Users',
})
route('Users', 'get', '/users/{id}', 'getUser', 'Read one account', {
  success: 'User account loaded.',
  role: 'admin',
  result: 'UserResult',
})
route('Users', 'post', '/users', 'createUser', 'Create a customer or staff account', {
  success: 'User account created.',
  role: 'admin',
  status: 201,
  request: body('CreateUser', { ...signup, role: 'CUSTOMER' }, { form: true }),
  result: 'UserResult',
  errors: [409],
  note: photo,
})
route('Users', 'patch', '/users/{id}', 'updateUser', 'Update an account or change its role', {
  success: 'User account updated.',
  role: 'admin',
  request: body(
    'UpdateUser',
    {
      ...account,
      firstName: 'Aline',
      lastName: 'Example',
      role: 'CUSTOMER',
      emergencyName: '',
      relationship: '',
      emergencyPhone: '',
      password: '',
      removePhoto: false,
    },
    { form: true },
  ),
  result: 'UserResult',
  errors: [409],
  note:
    'Edit the full name or the separate name fields. If both change, the separate fields take precedence. Leave password blank to keep it. Administrators cannot change their own role. ' +
    photo,
})
route('Users', 'delete', '/users/{id}', 'deleteUser', 'Delete another account', {
  success: 'User account deleted.',
  role: 'admin',
  result: 'Deleted',
  response: { ok: true, id: 'user_example' },
  errors: [400],
  note: 'You cannot delete your own active account.',
})
route('Settings', 'get', '/settings', 'getSettings', 'Read checkout and merchant settings', {
  success: 'Checkout settings loaded.',
  result: wrap('settings', 'StoreSettings'),
  note: 'If configured is false, merchant details are samples. Do not send funds.',
})
route('Settings', 'put', '/settings', 'replaceSettings', 'Replace checkout and merchant settings', {
  success: 'Checkout settings updated.',
  role: 'admin',
  request: body('SettingsInput', {
    fee,
    threshold,
    pickup,
    merchantName,
    airtelCode,
    mtnCode,
    bkCode,
    bkAccount,
  }),
  result: wrap('settings', 'StoreSettings'),
  note: 'This updates live checkout. Replace every sample value with your verified store details before saving.',
})
route('Uploads', 'post', '/uploads/image', 'uploadImage', 'Upload an image to Cloudinary', {
  success: 'Image uploaded.',
  role: 'account',
  status: 201,
  request: {
    required: true,
    content: {
      'multipart/form-data': {
        schema: ref('PhotoUpload'),
        example: { image: 'photo.png', folder: 'tumafresh/products' },
      },
      'application/json': json(ref('DataUpload'), { dataUrl: tinyPng, folder: 'tumafresh/products' }),
    },
  },
  result: 'UploadedImage',
  note: 'Choose a file or a base64 data URL. Use the private order payment endpoint for payment receipts.',
})

export const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'TumaFresh API',
    version: '1.0.0',
    description:
      'Browse fresh food, manage batch inventory and track orders in Rwanda. Prices are in RWF. Dates follow Kigali time.\n\nStart with **GET /api/health**. Run **POST /api/auth/signin** to authorize protected requests automatically. To use an existing token, select **Bearer auth** or **Authorize** and paste the token without the Bearer prefix. Bearer authorization takes precedence over the session cookie.\n\n**Try it out** sends real requests. Replace example IDs and use a test account for changes.',
  },
  servers: [{ url: '/', description: 'Current TumaFresh server' }],
  tags: Object.entries(groups).map(([name, description]) => ({ name, description })),
  paths,
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description:
          'TumaFresh Swagger UI sets this token after sign-in or registration. To enter a token manually, paste the JWT without the Bearer prefix.',
      },
      sessionCookie: {
        type: 'apiKey',
        in: 'cookie',
        name: 'tumafresh_token',
        description: 'Set automatically on sign-in. Browser JavaScript cannot set this HttpOnly cookie.',
      },
      checkoutCookie: {
        type: 'apiKey',
        in: 'cookie',
        name: 'tumafresh_checkout',
        description: 'Set automatically on guest checkout. Continue in the same browser.',
      },
    },
    schemas,
    responses: Object.fromEntries(
      Object.entries(failures).map(([code, [description, message]]) => [
        'Status' + code,
        { description, content: { 'application/json': json(ref('Error'), { message }) } },
      ]),
    ),
  },
}
