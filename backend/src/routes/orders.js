import express from 'express'
import { randomBytes } from 'node:crypto'
import { orderInput, paymentInput, deliveryInput, orderChange } from '../validation/orders.js'
import { prisma } from '../lib/prisma.js'
import {
  conflict,
  kigaliDay,
  makeId,
  moveBatch,
  storeSettings,
  takeStock,
  transaction,
} from '../lib/store.js'
import { cookieOptions, optionalAuth, requireAdmin, requireAuth } from '../middleware/auth.js'
import { upload } from '../middleware/upload.js'

const router = express.Router()
const withPayment = { payment: true }
const guestCookie = 'tumafresh_checkout'
function ownsOrder(req, order) {
  return Boolean(
    (order.customerId && req.user?.id === order.customerId) ||
    (order.guestKey && req.cookies[guestCookie] === order.guestKey),
  )
}
function serialize(row) {
  const { payment, guestKey, allocations, destination, customerId, ...details } = row
  const receiptImage = payment.submittedAt
    ? '/orders/' + row.id + '/receipt?v=' + payment.submittedAt.getTime()
    : ''
  return {
    order: {
      ...details,
      ...destination,
      customer: customerId,
      method: payment.method,
      receiptImage,
      date: new Date(row.createdAt.getTime() + 7200000).toISOString().slice(0, 10),
    },
    transaction: { ...payment, order: row.id, receiptImage },
  }
}
async function findOrder(db, id) {
  const row = await db.order.findUnique({
    where: { id },
    include: withPayment,
  })
  if (!row) throw conflict('Order not found.', 404)
  return row
}
async function orderList(where) {
  const rows = await prisma.order.findMany({
    where,
    omit: { guestKey: true, allocations: true },
    orderBy: { createdAt: 'desc' },
    include: withPayment,
  })
  const pairs = rows.map(serialize)
  return {
    orders: pairs.map((p) => p.order),
    transactions: pairs.map((p) => p.transaction),
  }
}

router.get('/admin/notifications', requireAuth, requireAdmin, async (_req, res) => {
  const rows = await prisma.order.findMany({
    where: {
      OR: [
        { status: 'Not delivered' },
        { status: 'Pending', payment: { is: { status: 'Pending', submittedAt: { not: null } } } },
      ],
    },
    select: { id: true, name: true, status: true },
    orderBy: { createdAt: 'desc' },
  })
  res.json({
    notifications: rows.map(({ id, name, status }) => ({
      id,
      message: (status === 'Not delivered' ? 'Delivery issue reported by ' : 'Payment submitted by ') + name,
    })),
  })
})

router.get('/admin/orders', requireAuth, requireAdmin, async (_req, res) => {
  const [records, customers] = await Promise.all([
    orderList({}),
    prisma.user.findMany({
      where: { role: 'CUSTOMER' },
      select: { id: true, name: true },
    }),
  ])
  res.json({ ...records, customers })
})
router.get('/orders', requireAuth, async (req, res) =>
  res.json(await orderList({ customerId: req.user.id })),
)
router.get('/orders/:id', optionalAuth, async (req, res) => {
  const row = await findOrder(prisma, req.params.id)
  if (ownsOrder(req, row) || req.user?.role === 'ADMIN' || req.user?.role === 'CLERK')
    return res.json(serialize(row))
  const { id, status, motoNumber, delivery } = row
  res.json({ order: { id, status, motoNumber, delivery, trackingOnly: true } })
})
router.get('/orders/:id/receipt', optionalAuth, async (req, res) => {
  const row = await findOrder(prisma, req.params.id)
  if (!ownsOrder(req, row) && !['ADMIN', 'CLERK'].includes(req.user?.role))
    throw conflict('Receipt unavailable.', 403)
  const proof = await prisma.receipt.findUnique({
    where: { paymentId: row.payment.id },
  })
  if (!proof) throw conflict('Receipt unavailable.', 404)
  res
    .set({
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    })
    .type(proof.mimeType)
    .send(Buffer.from(proof.image))
})

router.post('/orders', optionalAuth, async (req, res) => {
  const data = orderInput.parse(req.body)
  const ids = data.cart.map((item) => item.id)
  const [settings, products] = await Promise.all([
    storeSettings(),
    prisma.product.findMany({
      where: { id: { in: ids }, active: true },
      select: {
        id: true,
        name: true,
        price: true,
        unit: true,
        categoryId: true,
        batches: {
          where: { expires: { gte: kigaliDay() }, qty: { gt: 0 } },
          select: { qty: true },
        },
      },
    }),
  ])
  const invalid = () => conflict('Availability has changed. Please review your cart.')
  if (products.length !== ids.length) throw invalid()
  const quantities = new Map(data.cart.map((i) => [i.id, i.qty]))
  const items = products.map((p) => {
    const qty = quantities.get(p.id)
    if (p.batches.reduce((total, b) => total + b.qty, 0) < qty) throw invalid()
    return {
      id: p.id,
      name: p.name,
      unit: p.unit,
      category: p.categoryId,
      price: p.price,
      qty,
    }
  })
  const subtotal = items.reduce((sum, i) => sum + i.qty * i.price, 0)
  const discount = data.coupon === 'FRESH10' ? Math.round(subtotal * 0.1) : 0
  const pickup = data.delivery === 'Pickup'
  const fee = pickup || subtotal >= settings.threshold ? 0 : settings.fee
  const total = subtotal + fee - discount
  if (total !== data.total) throw conflict('Prices have changed. Please review the new total.')
  const guestKey = req.user ? null : req.cookies[guestCookie] || randomBytes(32).toString('hex')
  const row = await prisma.order.create({
    data: {
      id: makeId('TF'),
      customerId: req.user?.id,
      guestKey,
      name: data.name,
      email: data.email,
      phone: data.phone,
      delivery: data.delivery,
      time: data.time,
      instructions: data.instructions,
      destination: pickup
        ? { address: settings.pickup }
        : {
            province: data.province,
            district: data.district,
            sector: data.sector,
            cell: data.cell,
            village: data.village,
            address: data.address,
          },
      items,
      subtotal,
      discount,
      fee,
      total,
      payment: { create: { id: makeId('TX'), method: data.method } },
    },
    include: withPayment,
  })
  if (guestKey)
    res.cookie(guestCookie, guestKey, {
      ...cookieOptions(),
      maxAge: 90 * 86400000,
    })
  res.status(201).json(serialize(row))
})

function validateReceiptBytes(image, subtype) {
  const signatures = {
    png: '89504e470d0a1a0a',
    jpeg: 'ffd8ff',
    webp: '52494646',
  }
  if (
    !image.subarray(0, 8).toString('hex').startsWith(signatures[subtype]) ||
    (subtype === 'webp' && image.toString('ascii', 8, 12) !== 'WEBP')
  )
    throw conflict('Invalid receipt image.', 400)
  return { image, mimeType: 'image/' + subtype }
}

function readReceipt(source) {
  if (typeof source !== 'string' || source.length > 4000000)
    throw conflict('Choose a smaller receipt image.', 400)
  const match = /^data:image\/(webp|png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(source)
  if (!match) throw conflict('Upload a JPG, PNG or WebP receipt.', 400)
  return validateReceiptBytes(Buffer.from(match[2], 'base64'), match[1])
}

router.post('/orders/:id/payment', optionalAuth, upload.single('receiptImage'), async (req, res) => {
  let payment
  let proof
  if (req.file) {
    payment = paymentInput.omit({ receiptImage: true }).parse(req.body)
    const subtype = req.file.mimetype.split('/')[1]
    proof = validateReceiptBytes(req.file.buffer, subtype)
  } else {
    payment = paymentInput.parse(req.body)
    proof = readReceipt(payment.receiptImage)
  }
  const row = await transaction(async (db) => {
    const order = await findOrder(db, req.params.id)
    if (!ownsOrder(req, order)) throw conflict('Use the account or browser that placed the order.', 403)
    if (order.status !== 'Pending' || (order.payment.submittedAt && order.payment.status !== 'Failed'))
      throw conflict('Payment has already been submitted.')
    const updated = await db.payment.update({
      where: { id: order.payment.id },
      data: {
        payerPhone: payment.phone,
        method: payment.method,
        submittedAt: new Date(),
        status: 'Pending',
        receipt: { upsert: { create: proof, update: proof } },
      },
    })
    return { ...order, payment: updated }
  })
  res.json(serialize(row))
})

async function approve(db, order) {
  if (order.status !== 'Pending' || !order.payment.submittedAt || order.payment.status !== 'Pending') {
    throw conflict('Approval requires a pending order and an uploaded receipt.')
  }
  const allocations = []
  for (const item of order.items) {
    allocations.push(...(await takeStock(db, item.id, item.qty, 'Order ' + order.id)))
  }
  return {
    status: 'Order confirmed',
    allocations,
    payment: { update: { status: 'Successful', approvedAt: new Date() } },
  }
}

async function adminChange(db, order, data) {
  const { status, delivery } = order
  if (data.action === 'approve') return approve(db, order)
  if (data.action === 'payment') {
    const next = data.status
    if (next === order.payment.status) return {}
    if (next === 'Successful') return approve(db, order)
    if (next === 'Refunded' && status === 'Cancelled' && order.payment.status === 'Successful')
      return { payment: { update: { status: next } } }
    if (status === 'Pending' && next === 'Failed' && order.payment.submittedAt)
      return { payment: { update: { status: next } } }
    throw conflict('Check the order and payment status before updating.')
  }
  if (['Cancelled', 'Delivered'].includes(status)) throw conflict('This order is closed.')
  if (data.action === 'dispatch') {
    if (delivery !== 'Delivery' || status === 'Pending' || order.payment.status !== 'Successful')
      throw conflict('Confirm this delivery order first.')
    const { motoNumber, riderPhone } = data
    return {
      motoNumber: motoNumber.toUpperCase(),
      riderPhone: riderPhone || null,
      status: 'Out for delivery',
    }
  }
  if (data.action !== 'progress') throw conflict('Unknown action.', 400)
  if (data.status === 'Cancelled') {
    // Orders keep snapshots even when a product and its stock batches have been deleted.
    const products = order.allocations.length
      ? await db.product.findMany({
          where: { id: { in: order.allocations.map((part) => part.productId) } },
          select: { id: true },
        })
      : []
    const existing = new Set(products.map((product) => product.id))
    for (const part of order.allocations) {
      if (!existing.has(part.productId)) continue
      await moveBatch(db, part.productId, part.batch, part.qty, 'Cancelled ' + order.id)
    }
    return {
      status: 'Cancelled',
      allocations: [],
      ...(order.payment.status === 'Pending' ? { payment: { update: { status: 'Failed' } } } : {}),
    }
  }
  const next = { 'Order confirmed': 'Packing', Packing: 'Ready for dispatch' }
  if (delivery === 'Pickup') next['Ready for dispatch'] = 'Delivered'
  if (!next[status] || next[status] !== data.status)
    throw conflict('This order needs a different next step.')
  return { status: data.status }
}

router.patch('/admin/orders/:id', requireAuth, requireAdmin, async (req, res) => {
  const row = await transaction(async (db) => {
    const order = await findOrder(db, req.params.id)
    const data = await adminChange(db, order, orderChange.parse(req.body))
    return db.order.update({
      where: { id: order.id },
      data,
      include: withPayment,
    })
  })
  res.json(serialize(row))
})

router.post('/orders/:id/delivery', optionalAuth, async (req, res) => {
  const { delivered } = deliveryInput.parse(req.body)
  const order = await findOrder(prisma, req.params.id)
  if (!ownsOrder(req, order)) throw conflict('Use the account or browser that placed this order.', 403)
  if (order.status !== 'Out for delivery' || !order.motoNumber)
    throw conflict('This delivery is not awaiting confirmation.')
  const row = await prisma.order.update({
    where: {
      id: order.id,
      status: 'Out for delivery',
      updatedAt: order.updatedAt,
    },
    data: { status: delivered ? 'Delivered' : 'Not delivered' },
    include: withPayment,
  })
  res.json(serialize(row))
})

export default router
