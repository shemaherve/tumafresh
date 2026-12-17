import express from 'express'
import { Prisma } from '@prisma/client'
import {
  productSchema,
  categorySchema,
  supplierSchema,
  stockSchema,
  bulkSchema,
  productFilters,
  adminProductFilters,
  stockFilters,
  catalogFilters,
} from '../validation/catalog.js'
import { prisma } from '../lib/prisma.js'
import { uploadBufferToCloudinary, uploadDataUrlToCloudinary } from '../lib/cloudinary.js'
import { requireAdmin, requireAuth } from '../middleware/auth.js'
import { upload } from '../middleware/upload.js'
import {
  makeId,
  kigaliDay,
  conflict,
  transaction,
  storeSettings,
  serializeSettings,
  settingsSchema,
  moveBatch,
  takeStock,
} from '../lib/store.js'

const router = express.Router()

// Only public responses are shared. Writes through this API invalidate both
// the completed result and any older in-flight read, including stock changes
// from order approval, cancellation or delivery.
const publicReads = new Map()
const publicRead = (key, load) => {
  const current = publicReads.get(key)
  if (current && current.expires > Date.now()) return current.promise
  const entry = { expires: Infinity }
  entry.promise = Promise.resolve()
    .then(load)
    .then((result) => {
      entry.expires = Date.now() + 10000
      return result
    })
    .catch((err) => {
      if (publicReads.get(key) === entry) publicReads.delete(key)
      throw err
    })
  publicReads.set(key, entry)
  return entry.promise
}
router.use((req, res, next) => {
  if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method)) {
    res.once('finish', () => {
      if (res.statusCode < 400) publicReads.clear()
    })
  }
  next()
})

function serializeProduct(p) {
  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    category: p.categoryId || '',
    supplier: p.supplierId || '',
    unit: p.unit,
    price: p.price,
    cost: p.cost,
    previous: p.previous ?? undefined,
    origin: p.origin,
    description: p.description,
    storage: p.storage,
    images: p.images || [],
    minimum: p.minimum,
    active: p.active,
    rating: p.rating,
    popularity: p.popularity ?? 0,
    seasonal: p.seasonal,
    createdAt: p.createdAt,
  }
}

function serializeBatch(b) {
  return {
    id: b.id,
    product: b.productId,
    qty: b.qty,
    received: b.received,
    expires: b.expires,
  }
}

function serializeMovement(m) {
  return {
    id: m.id,
    date: m.date,
    product: m.productId,
    batch: m.batch,
    qty: m.qty,
    reason: m.reason,
  }
}

async function resolveImages(images, folder) {
  return Promise.all(
    images
      .filter((img) => img.trim())
      .map(async (img) => {
        if (img.startsWith('data:image/')) {
          const uploaded = await uploadDataUrlToCloudinary(img, folder)
          return uploaded.url
        } else {
          return img.trim()
        }
      }),
  )
}

async function normalizeProductBody(req, partial = false) {
  const body = { ...(req.body || {}) }
  const uploadedFiles = Array.isArray(req.files)
    ? req.files
    : [...(req.files?.image || []), ...(req.files?.images || [])]
  if (req.is('multipart/form-data') || uploadedFiles.length) {
    for (const key of ['active', 'seasonal']) {
      if (body[key] === 'true') body[key] = true
      else if (body[key] === 'false') body[key] = false
      else if (body[key] === '') delete body[key]
    }
    for (const key of ['previous', 'expires', 'category', 'supplier', 'stock', 'minimum', 'expectedStock']) {
      if (body[key] === '') {
        if (key === 'previous') body[key] = null
        else delete body[key]
      }
    }
    if (partial) {
      for (const key of Object.keys(body)) {
        if (body[key] === '') delete body[key]
      }
    }
    if (body.expectedStock !== undefined) body.expectedStock = Number(body.expectedStock)
    const rawImages = Array.isArray(body.images)
      ? body.images
      : typeof body.images === 'string' && body.images.trim()
        ? body.images.split(',').map((s) => s.trim())
        : []
    const fileUrls = await Promise.all(
      uploadedFiles.map((f) => uploadBufferToCloudinary(f.buffer, 'tumafresh/products').then((u) => u.url)),
    )
    delete body.image
    const merged = [...fileUrls, ...rawImages.filter(Boolean)]
    if (merged.length || !partial) body.images = merged
    else delete body.images
  }
  return body
}

async function normalizeCategoryBody(req, partial = false) {
  const body = { ...(req.body || {}) }
  if (partial) {
    for (const key of Object.keys(body)) {
      if (body[key] === '') delete body[key]
    }
  }
  if (req.file) {
    const uploaded = await uploadBufferToCloudinary(req.file.buffer, 'tumafresh/categories')
    body.image = uploaded.url
  } else if (body.image === '') {
    delete body.image
  }
  return body
}

// Keep private inventory records and supplier contact details out of the storefront.
const categoriesQuery = () => prisma.category.findMany({ orderBy: { createdAt: 'asc' } })
const publicCategories = () => publicRead('categories', categoriesQuery)
router.get('/categories', async (_req, res) => res.json({ categories: await publicCategories() }))

// Return the complete catalog in one PostgreSQL round trip, without joining
// independent collections together (which would multiply the number of rows).
const publicSuppliers = Prisma.sql`
  SELECT id, name, location, district, province FROM "Supplier" ORDER BY "createdAt" DESC`

function availableProducts() {
  return Prisma.sql`
    SELECT p.*, COALESCE(q.stock, 0) AS stock
    FROM "Product" p LEFT JOIN (
      SELECT "productId", SUM(qty)::int AS stock FROM "Batch"
      WHERE expires >= ${kigaliDay()} AND qty > 0 GROUP BY "productId"
    ) q ON p.id = q."productId"
    WHERE p.active ORDER BY p."createdAt" DESC, p.id ASC`
}

function publicProduct(row) {
  const product = serializeProduct(row)
  delete product.cost
  delete product.minimum
  product.stock = row.stock
  return product
}

// Prisma stores these columns as UTC timestamps without a zone. PostgreSQL
// serializes nested JSON dates without Prisma's usual trailing Z.
const utc = (date) => new Date(date + 'Z').toISOString()
const withDates = (row) => ({ ...row, createdAt: utc(row.createdAt), updatedAt: utc(row.updatedAt) })

async function catalog(admin, includeMovements = false) {
  const suppliers = admin
    ? Prisma.sql`SELECT * FROM "Supplier" ORDER BY "createdAt" DESC`
    : publicSuppliers
  const products = admin
    ? Prisma.sql`SELECT * FROM "Product" ORDER BY "createdAt" DESC, id ASC`
    : availableProducts()
  const history = includeMovements
    ? Prisma.sql`(SELECT json_agg(m ORDER BY m."createdAt" DESC) FROM "StockMovement" m)`
    : Prisma.sql`NULL::json`
  const extras = admin
    ? Prisma.sql`
        (SELECT json_agg(b ORDER BY b."createdAt" DESC) FROM "Batch" b) AS batches,
        ${history} AS movements`
    : Prisma.sql`
        (SELECT json_object_agg(s.product, s.units) FROM (
          SELECT item->>'id' AS product, SUM((item->>'qty')::int)::int AS units
          FROM "Order" CROSS JOIN LATERAL jsonb_array_elements(items) item
          WHERE status = 'Delivered' GROUP BY item->>'id'
        ) s) AS sales`
  const [result] = await prisma.$queryRaw`
    SELECT (SELECT json_agg(c ORDER BY c."createdAt") FROM "Category" c) AS categories,
           (SELECT json_agg(s) FROM (${suppliers}) s) AS suppliers,
           (SELECT json_agg(p) FROM (${products}) p) AS products,
           (SELECT row_to_json(t) FROM "StoreSettings" t WHERE t.id = 'store') AS settings,
           ${extras}`
  return {
    categories: (result.categories ?? []).map(withDates),
    suppliers: admin ? (result.suppliers ?? []).map(withDates) : result.suppliers ?? [],
    settings: serializeSettings(result.settings),
    products: (result.products ?? []).map((row) => {
      const product = admin ? serializeProduct(row) : publicProduct(row)
      product.createdAt = utc(row.createdAt)
      return product
    }),
    batches: (result.batches ?? []).map(serializeBatch),
    movements: (result.movements ?? []).map(serializeMovement),
    sales: result.sales ?? {},
  }
}

const productList = () => publicRead('products', async () =>
  (await prisma.$queryRaw(availableProducts())).map(publicProduct))
const supplierList = () => publicRead('suppliers', () => prisma.$queryRaw(publicSuppliers))

const storefront = () => publicRead('catalog', () => catalog(false))
router.get('/catalog', async (_req, res) => res.json(await storefront()))
router.get('/products', async (req, res) => {
  const { q, category, supplier, inStock } = productFilters.parse(req.query)
  const products = await productList()
  res.json({
    products: products.filter(
      (p) =>
        (!q || p.name.toLowerCase().includes(q.toLowerCase())) &&
        (!category || p.category === category) &&
        (!supplier || p.supplier === supplier) &&
        (inStock === undefined || p.stock > 0 === (inStock === 'true')),
    ),
  })
})
router.get('/suppliers', async (_req, res) => res.json({ suppliers: await supplierList() }))
router.get('/settings', async (_req, res) => res.json({ settings: await storeSettings() }))

function publicItem(name, load) {
  return async (req, res) => {
    const row = (await load()).find((item) => item.id === req.params.id)
    if (!row) throw conflict('Record not found.', 404)
    res.json({ [name]: row })
  }
}
router.get('/products/:id', publicItem('product', productList))
router.get('/categories/:id', publicItem('category', publicCategories))
router.get('/suppliers/:id', publicItem('supplier', supplierList))
router.get('/stock', requireAuth, requireAdmin, async (req, res) => {
  const { product: productId } = stockFilters.parse(req.query)
  const query = { where: { productId }, orderBy: { createdAt: 'desc' } }
  const [batches, movements] = await Promise.all([
    prisma.batch.findMany(query),
    prisma.stockMovement.findMany(query),
  ])
  res.json({ batches: batches.map(serializeBatch), movements: movements.map(serializeMovement) })
})
router.get('/admin/catalog', requireAuth, requireAdmin, async (req, res) => {
  const { movements } = catalogFilters.parse(req.query)
  res.json(await catalog(true, movements !== 'false'))
})
router.get('/admin/suppliers/:id', requireAuth, requireAdmin, async (req, res) => {
  const supplier = await prisma.supplier.findUnique({ where: { id: req.params.id } })
  if (!supplier) throw conflict('Supplier not found.', 404)
  res.json({ supplier })
})
router.get('/admin/products', requireAuth, requireAdmin, async (req, res) => {
  const { q, category, supplier, inStock, active } = adminProductFilters.parse(req.query)
  const [rows, batches] = await Promise.all([
    prisma.product.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'asc' }] }),
    prisma.batch.groupBy({
      by: ['productId'],
      where: { expires: { gte: kigaliDay() }, qty: { gt: 0 } },
      _sum: { qty: true },
    }),
  ])
  const qty = new Map(batches.map((b) => [b.productId, b._sum?.qty]))
  const products = rows
    .map((row) => ({ ...serializeProduct(row), stock: qty.get(row.id) || 0 }))
    .filter(
      (p) =>
        (!q || p.name.toLowerCase().includes(q.toLowerCase()) || p.sku.toLowerCase().includes(q.toLowerCase())) &&
        (!category || p.category === category) &&
        (!supplier || p.supplier === supplier) &&
        (active === undefined || p.active === (active === 'true')) &&
        (inStock === undefined || p.stock > 0 === (inStock === 'true')),
    )
  res.json({ products })
})
router.get('/admin/products/:id', requireAuth, requireAdmin, async (req, res) => {
  const [row, sum] = await Promise.all([
    prisma.product.findUnique({ where: { id: req.params.id } }),
    prisma.batch.aggregate({
      where: { productId: req.params.id, expires: { gte: kigaliDay() }, qty: { gt: 0 } },
      _sum: { qty: true },
    }),
  ])
  if (!row) throw conflict('Product not found.', 404)
  res.json({ product: { ...serializeProduct(row), stock: sum._sum?.qty || 0 } })
})
router.put('/settings', requireAuth, requireAdmin, async (req, res) => {
  if (req.user.role !== 'ADMIN') throw conflict('Only administrators can edit store settings.', 403)
  const data = settingsSchema.parse(req.body)
  await prisma.storeSettings.upsert({
    where: { id: 'store' },
    create: { id: 'store', ...data },
    update: data,
  })
  res.json({ settings: await storeSettings() })
})

router.post('/stock', requireAuth, requireAdmin, async (req, res) => {
  const { product: productId, batch, qty, reason, dates, expected } = stockSchema.parse(req.body)
  const movement = await transaction(async (db) => {
    if (!dates) return moveBatch(db, productId, batch, qty, reason, expected)
    if (qty < 1 || dates.received > kigaliDay() || dates.expires < dates.received) {
      throw conflict('Check the received date, expiration date and quantity.', 400)
    }
    const existing = await db.batch.findFirst({
      where: { id: { equals: batch, mode: 'insensitive' } },
      select: { id: true },
    })
    if (existing) throw conflict('Choose a unique batch number.')
    await db.batch.create({ data: { id: batch, productId, qty, ...dates } })
    return db.stockMovement.create({
      data: {
        id: makeId('MOV'),
        productId,
        batch,
        qty,
        reason,
        date: kigaliDay(),
      },
    })
  })
  res.status(201).json({ movement: serializeMovement(movement) })
})

const productUpload = upload.fields([
  { name: 'image', maxCount: 8 },
  { name: 'images', maxCount: 8 },
])

// Products CRUD
router.post('/products', requireAuth, requireAdmin, productUpload, async (req, res, next) => {
  try {
    const body = await normalizeProductBody(req, false)
    const parsed = productSchema.safeParse(body)
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message })
    }
    const data = parsed.data
    const previous = data.previous ? Number(data.previous) : null
    if (previous && previous <= data.price) {
      return res.status(400).json({ message: 'Regular price must exceed the selling price.' })
    }

    const dupSku = await prisma.product.findFirst({
      where: { sku: { equals: data.sku, mode: 'insensitive' } },
      select: { id: true },
    })
    if (dupSku) {
      return res.status(409).json({ message: 'This SKU is already in use.' })
    }

    const uploadedImages = await resolveImages(data.images, 'tumafresh/products')
    if (!uploadedImages.length) {
      return res.status(400).json({ message: 'Choose at least one product image.' })
    }

    const productId = makeId('P')
    const initialStock = data.stock ?? 0
    const expires = data.expires || kigaliDay(7)
    const today = kigaliDay()

    if (initialStock > 0 && expires < today) {
      return res.status(400).json({ message: 'Expiration date cannot be in the past.' })
    }

    const created = await transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          id: productId,
          sku: data.sku,
          name: data.name,
          categoryId: data.category || null,
          supplierId: data.supplier || null,
          origin: data.origin,
          unit: data.unit,
          price: data.price,
          cost: data.cost,
          previous,
          minimum: data.minimum,
          active: data.active,
          seasonal: data.seasonal,
          storage: data.storage,
          description: data.description,
          images: uploadedImages,
          popularity: 0,
        },
      })

      let batch = null
      let movement = null
      if (initialStock > 0) {
        const batchId = makeId('LOT')
        batch = await tx.batch.create({
          data: {
            id: batchId,
            productId,
            qty: initialStock,
            received: today,
            expires,
          },
        })
        movement = await tx.stockMovement.create({
          data: {
            id: makeId('MOV'),
            productId,
            batch: batchId,
            qty: initialStock,
            date: today,
            reason: 'Received',
          },
        })
      }
      return { product, batch, movement }
    })

    res.status(201).json({
      product: serializeProduct(created.product),
      batch: created.batch ? serializeBatch(created.batch) : null,
      movement: created.movement ? serializeMovement(created.movement) : null,
    })
  } catch (error) {
    next(error)
  }
})

router.patch('/products/:id', requireAuth, requireAdmin, productUpload, async (req, res, next) => {
  try {
    const { id } = req.params
    const existing = await prisma.product.findUnique({ where: { id } })
    if (!existing) return res.status(404).json({ message: 'Product not found.' })

    const body = await normalizeProductBody(req, true)
    const changes = productSchema.partial().parse(body)
    if (!Object.keys(changes).length) throw conflict('Provide at least one field to update.', 400)
    const parsed = productSchema.safeParse({ ...serializeProduct(existing), ...changes })
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message })
    }
    const data = parsed.data
    const previous = data.previous ? Number(data.previous) : null
    if (previous && previous <= data.price) {
      return res.status(400).json({ message: 'Regular price must exceed the selling price.' })
    }

    const dupSku = await prisma.product.findFirst({
      where: {
        id: { not: id },
        sku: { equals: data.sku, mode: 'insensitive' },
      },
      select: { id: true },
    })
    if (dupSku) {
      return res.status(409).json({ message: 'This SKU is already in use.' })
    }

    const uploadedImages = await resolveImages(data.images, 'tumafresh/products')
    if (!uploadedImages.length) {
      return res.status(400).json({ message: 'Choose at least one product image.' })
    }

    const today = kigaliDay()
    const updated = await transaction(async (tx) => {
      const product = await tx.product.update({
        where: { id },
        data: {
          sku: data.sku,
          name: data.name,
          categoryId: data.category || null,
          supplierId: data.supplier || null,
          origin: data.origin,
          unit: data.unit,
          price: data.price,
          cost: data.cost,
          previous,
          minimum: data.minimum,
          active: data.active,
          seasonal: data.seasonal,
          storage: data.storage,
          description: data.description,
          images: uploadedImages,
        },
      })

      if (typeof data.stock === 'number') {
        const currentBatches = await tx.batch.findMany({
          where: { productId: id, qty: { gt: 0 }, expires: { gte: today } },
          orderBy: { expires: 'asc' },
        })
        const currentStock = currentBatches.reduce((sum, b) => sum + b.qty, 0)
        if (data.expectedStock !== undefined && currentStock !== data.expectedStock)
          throw conflict('Stock has changed. Refresh the product before editing.')
        const delta = data.stock - currentStock

        if (delta > 0) {
          const expires = data.expires || kigaliDay(7)
          if (expires < today)
            throw Object.assign(new Error('Expiration date cannot be in the past.'), { status: 400 })
          const batchId = makeId('LOT')
          await tx.batch.create({
            data: {
              id: batchId,
              productId: id,
              qty: delta,
              received: today,
              expires,
            },
          })
          await tx.stockMovement.create({
            data: {
              id: makeId('MOV'),
              productId: id,
              batch: batchId,
              qty: delta,
              date: today,
              reason: 'Adjustment',
            },
          })
        } else if (delta < 0) {
          await takeStock(tx, id, -delta, 'Adjustment', currentBatches)
        }
      }

      return product
    })

    res.json({ product: serializeProduct(updated) })
  } catch (error) {
    next(error)
  }
})

async function changeProducts(ids, archive) {
  const where = { id: { in: ids } }
  await transaction(async (db) => {
    if (!archive) {
      const history = await db.stockMovement.findFirst({
        where: { productId: { in: ids } },
        select: { id: true },
      })
      if (history)
        throw conflict(
          'A selected product has stock history. Archive it to preserve the inventory records.',
        )
    }
    const result = archive
      ? await db.product.updateMany({ where, data: { active: false } })
      : await db.product.deleteMany({ where })
    if (result.count !== ids.length)
      throw ids.length === 1
        ? conflict('Product not found.', 404)
        : conflict('Product selection changed. Refresh the catalog.')
  })
}

router.post('/products/bulk', requireAuth, requireAdmin, async (req, res) => {
  const { ids, action } = bulkSchema.parse(req.body)
  await changeProducts(ids, action === 'archive')
  res.json({ ok: true })
})

router.delete('/products/:id', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params
  // The unique ID limits this to one row. Its batches and movements cascade in the same statement.
  const { count } = await prisma.product.deleteMany({ where: { id } })
  if (!count) throw conflict('Product not found.', 404)
  res.json({ ok: true, id })
})

// Categories CRUD
router.post('/categories', requireAuth, requireAdmin, upload.single('image'), async (req, res, next) => {
  try {
    const body = await normalizeCategoryBody(req, false)
    const parsed = categorySchema.safeParse(body)
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message })
    const { name, title, color, image } = parsed.data

    const dup = await prisma.category.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
      select: { id: true },
    })
    if (dup) return res.status(409).json({ message: 'Name already in use.' })

    const resolved = image
      ? (await resolveImages([image], 'tumafresh/categories'))[0]
      : '/images/basket.webp'
    const category = await prisma.category.create({
      data: {
        id: makeId('CA'),
        name,
        title,
        color: color || '#eef6df',
        image: resolved || '/images/basket.webp',
      },
    })
    res.status(201).json({ category })
  } catch (error) {
    next(error)
  }
})

router.patch('/categories/:id', requireAuth, requireAdmin, upload.single('image'), async (req, res, next) => {
  try {
    const { id } = req.params
    const existing = await prisma.category.findUnique({ where: { id } })
    if (!existing) return res.status(404).json({ message: 'Category not found.' })

    const body = await normalizeCategoryBody(req, true)
    const changes = categorySchema.partial().parse(body)
    if (!Object.keys(changes).length) throw conflict('Provide at least one field to update.', 400)
    const parsed = categorySchema.safeParse({ ...existing, ...changes })
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message })
    const { name, title, color, image } = parsed.data

    const dup = await prisma.category.findFirst({
      where: { id: { not: id }, name: { equals: name, mode: 'insensitive' } },
      select: { id: true },
    })
    if (dup) return res.status(409).json({ message: 'Name already in use.' })

    const resolved = image ? (await resolveImages([image], 'tumafresh/categories'))[0] : existing.image
    const category = await prisma.category.update({
      where: { id },
      data: {
        name,
        title,
        color: color || existing.color,
        image: resolved || existing.image,
      },
    })
    res.json({ category })
  } catch (error) {
    next(error)
  }
})

router.delete('/categories/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params
    const existing = await prisma.category.findUnique({ where: { id } })
    if (!existing) return res.status(404).json({ message: 'Category not found.' })
    await prisma.category.delete({ where: { id } })
    res.json({ ok: true, id })
  } catch (error) {
    next(error)
  }
})

// Suppliers CRUD
router.post('/suppliers', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const parsed = supplierSchema.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message })
    const d = parsed.data

    const dup = await prisma.supplier.findFirst({
      where: { name: { equals: d.name, mode: 'insensitive' } },
      select: { id: true },
    })
    if (dup) return res.status(409).json({ message: 'This supplier name is already in use.' })

    const location =
      d.location ||
      [d.sector, d.district].filter(Boolean).join(', ') ||
      d.province ||
      d.address ||
      'Rwanda'

    const supplier = await prisma.supplier.create({
      data: {
        id: makeId('SUP'),
        name: d.name,
        phone: d.phone,
        location,
        province: d.province || null,
        district: d.district || null,
        sector: d.sector || null,
        cell: d.cell || null,
        village: d.village || null,
        address: d.address || null,
        notes: d.notes || null,
      },
    })
    res.status(201).json({ supplier })
  } catch (error) {
    next(error)
  }
})

router.patch('/suppliers/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params
    const existing = await prisma.supplier.findUnique({ where: { id } })
    if (!existing) return res.status(404).json({ message: 'Supplier not found.' })

    const changes = supplierSchema.partial().parse(req.body)
    if (!Object.keys(changes).length) throw conflict('Provide at least one field to update.', 400)
    const parsed = supplierSchema.safeParse({ ...existing, ...changes })
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message })
    const d = parsed.data

    const dup = await prisma.supplier.findFirst({
      where: {
        id: { not: id },
        name: { equals: d.name, mode: 'insensitive' },
      },
      select: { id: true },
    })
    if (dup) return res.status(409).json({ message: 'This supplier name is already in use.' })

    const location =
      d.location ||
      [d.sector, d.district].filter(Boolean).join(', ') ||
      d.province ||
      d.address ||
      existing.location

    const supplier = await prisma.supplier.update({
      where: { id },
      data: {
        name: d.name,
        phone: d.phone,
        location,
        province: d.province || null,
        district: d.district || null,
        sector: d.sector || null,
        cell: d.cell || null,
        village: d.village || null,
        address: d.address || null,
        notes: d.notes || null,
      },
    })
    res.json({ supplier })
  } catch (error) {
    next(error)
  }
})

router.delete('/suppliers/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params
    const existing = await prisma.supplier.findUnique({ where: { id } })
    if (!existing) return res.status(404).json({ message: 'Supplier not found.' })
    await prisma.supplier.delete({ where: { id } })
    res.json({ ok: true, id })
  } catch (error) {
    next(error)
  }
})

export default router
