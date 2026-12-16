import express from 'express'
import crypto from 'node:crypto'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import { uploadDataUrlToCloudinary } from '../lib/cloudinary.js'
import { requireAdmin, requireAuth } from '../middleware/auth.js'
import { seedCatalogIfEmpty } from '../../prisma/catalogData.js'

const router = express.Router()

function kigaliDay(offset = 0) {
  return new Date(Date.now() + offset * 86400000 + 7200000).toISOString().slice(0, 10)
}

function makeId(prefix) {
  return prefix + '-' + crypto.randomBytes(4).toString('hex').toUpperCase()
}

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
    rating: p.rating ?? 4.8,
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
  const result = []
  for (const img of images) {
    if (typeof img !== 'string' || !img.trim()) continue
    if (img.startsWith('data:image/')) {
      const uploaded = await uploadDataUrlToCloudinary(img, folder)
      result.push(uploaded.url)
    } else {
      result.push(img.trim())
    }
  }
  return result
}

const productSchema = z.object({
  name: z.string().trim().min(1, 'Enter a product name.'),
  sku: z.string().trim().min(1, 'Enter a SKU.'),
  category: z.string().trim().optional().default(''),
  supplier: z.string().trim().optional().default(''),
  origin: z.string().trim().min(1, 'Enter product origin.'),
  unit: z.string().trim().min(1, 'Enter selling unit.'),
  price: z.coerce.number().int().min(1, 'Price must be at least 1 RWF.'),
  cost: z.coerce.number().int().min(0),
  previous: z.union([z.coerce.number().int().min(0), z.literal(''), z.null(), z.undefined()]),
  minimum: z.coerce.number().int().min(0).default(8),
  stock: z.coerce.number().int().min(0).optional(),
  expires: z.string().optional(),
  active: z.boolean().default(true),
  seasonal: z.boolean().default(false),
  storage: z.string().trim().min(1, 'Enter storage instructions.'),
  description: z.string().trim().min(1, 'Enter a description.'),
  images: z.array(z.string()).min(1, 'Choose at least one product image.'),
})

const categorySchema = z.object({
  name: z.string().trim().min(1, 'Enter a category name.'),
  title: z.string().trim().min(1, 'Enter a shop heading.'),
  color: z.string().trim().optional().default('#eef6df'),
  image: z.string().trim().optional(),
})

const supplierSchema = z.object({
  name: z.string().trim().min(2, 'Enter supplier name.'),
  phone: z.string().trim().regex(/^(?:\+?250|0)7\d{8}$/, 'Use 07XXXXXXXX or +2507XXXXXXXX.'),
  location: z.string().trim().optional(),
  province: z.string().trim().optional().nullable(),
  district: z.string().trim().optional().nullable(),
  sector: z.string().trim().optional().nullable(),
  cell: z.string().trim().optional().nullable(),
  village: z.string().trim().optional().nullable(),
  address: z.string().trim().optional().nullable(),
  notes: z.string().trim().max(200).optional().nullable(),
})

// Public catalog feed used by Home, Shop, Product Details, and Admin
router.get('/catalog', async (_req, res, next) => {
  try {
    await seedCatalogIfEmpty(prisma)
    const [categories, suppliers, products, batches, movements] = await Promise.all([
      prisma.category.findMany({ orderBy: { createdAt: 'asc' } }),
      prisma.supplier.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.product.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'asc' }] }),
      prisma.batch.findMany({ orderBy: { createdAt: 'desc' } }),
      prisma.stockMovement.findMany({ orderBy: { createdAt: 'desc' } }),
    ])
    res.json({
      categories,
      suppliers,
      products: products.map(serializeProduct),
      batches: batches.map(serializeBatch),
      movements: movements.map(serializeMovement),
    })
  } catch (error) {
    next(error)
  }
})

// Products CRUD
router.post('/products', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const parsed = productSchema.safeParse(req.body)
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

    const created = await prisma.$transaction(async (tx) => {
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

router.patch('/products/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params
    const existing = await prisma.product.findUnique({ where: { id } })
    if (!existing) return res.status(404).json({ message: 'Product not found.' })

    const parsed = productSchema.safeParse(req.body)
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.issues[0].message })
    }
    const data = parsed.data
    const previous = data.previous ? Number(data.previous) : null
    if (previous && previous <= data.price) {
      return res.status(400).json({ message: 'Regular price must exceed the selling price.' })
    }

    const dupSku = await prisma.product.findFirst({
      where: { id: { not: id }, sku: { equals: data.sku, mode: 'insensitive' } },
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
    const updated = await prisma.$transaction(async (tx) => {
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
        const delta = data.stock - currentStock

        if (delta > 0) {
          const expires = data.expires || kigaliDay(7)
          if (expires < today) throw Object.assign(new Error('Expiration date cannot be in the past.'), { status: 400 })
          const batchId = makeId('LOT')
          await tx.batch.create({
            data: { id: batchId, productId: id, qty: delta, received: today, expires },
          })
          await tx.stockMovement.create({
            data: { id: makeId('MOV'), productId: id, batch: batchId, qty: delta, date: today, reason: 'Adjustment' },
          })
        } else if (delta < 0) {
          let left = -delta
          for (const b of currentBatches) {
            const take = Math.min(b.qty, left)
            if (take > 0) {
              await tx.batch.update({ where: { id: b.id }, data: { qty: b.qty - take } })
              await tx.stockMovement.create({
                data: { id: makeId('MOV'), productId: id, batch: b.id, qty: -take, date: today, reason: 'Adjustment' },
              })
              left -= take
            }
            if (left === 0) break
          }
        }
      }

      const batches = await tx.batch.findMany({ where: { productId: id }, orderBy: { createdAt: 'desc' } })
      const movements = await tx.stockMovement.findMany({ where: { productId: id }, orderBy: { createdAt: 'desc' } })
      return { product, batches, movements }
    })

    res.json({
      product: serializeProduct(updated.product),
      batches: updated.batches.map(serializeBatch),
      movements: updated.movements.map(serializeMovement),
    })
  } catch (error) {
    next(error)
  }
})

router.delete('/products/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params
    const existing = await prisma.product.findUnique({ where: { id } })
    if (!existing) return res.status(404).json({ message: 'Product not found.' })
    await prisma.product.delete({ where: { id } })
    res.json({ ok: true, id })
  } catch (error) {
    next(error)
  }
})

// Categories CRUD
router.post('/categories', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const parsed = categorySchema.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message })
    const { name, title, color, image } = parsed.data

    const dup = await prisma.category.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
      select: { id: true },
    })
    if (dup) return res.status(409).json({ message: 'Name already in use.' })

    const resolved = image ? (await resolveImages([image], 'tumafresh/categories'))[0] : '/images/basket.webp'
    const category = await prisma.category.create({
      data: { id: makeId('CA'), name, title, color: color || '#eef6df', image: resolved || '/images/basket.webp' },
    })
    res.status(201).json({ category })
  } catch (error) {
    next(error)
  }
})

router.patch('/categories/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params
    const existing = await prisma.category.findUnique({ where: { id } })
    if (!existing) return res.status(404).json({ message: 'Category not found.' })

    const parsed = categorySchema.safeParse(req.body)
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
      data: { name, title, color: color || existing.color, image: resolved || existing.image },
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
      d.location || [d.sector, d.district].filter(Boolean).join(', ') || d.province || d.address || 'Rwanda'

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

    const parsed = supplierSchema.safeParse(req.body)
    if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message })
    const d = parsed.data

    const dup = await prisma.supplier.findFirst({
      where: { id: { not: id }, name: { equals: d.name, mode: 'insensitive' } },
      select: { id: true },
    })
    if (dup) return res.status(409).json({ message: 'This supplier name is already in use.' })

    const location =
      d.location || [d.sector, d.district].filter(Boolean).join(', ') || d.province || d.address || existing.location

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
