import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import { prisma } from './prisma.js'

export const makeId = (prefix) => prefix + '-' + randomBytes(12).toString('hex').toUpperCase()
export const kigaliDay = (offset = 0) =>
  new Date(Date.now() + offset * 86400000 + 7200000).toISOString().slice(0, 10)
export const conflict = (message, status = 409) => Object.assign(new Error(message), { status })
export const transaction = (work) =>
  prisma.$transaction(work, {
    isolationLevel: 'Serializable',
    maxWait: 8000,
    timeout: 30000,
  })

const dialCode = z
  .string()
  .trim()
  .max(48)
  .regex(/^\*\d+(?:\*\d+)*#$/, 'Enter a dial code beginning with * and ending with #.')
export const settingsSchema = z.object({
  fee: z.coerce.number().int().min(0).max(100000000),
  threshold: z.coerce.number().int().min(1).max(100000000),
  pickup: z.string().trim().min(2).max(240),
  merchantName: z.string().trim().min(2).max(100),
  airtelCode: dialCode,
  mtnCode: dialCode,
  bkCode: dialCode,
  bkAccount: z.string().trim().min(2).max(60),
})

const defaults = {
  fee: 1500,
  threshold: 25000,
  pickup: 'KG 17 Ave, Remera, Kigali',
  merchantName: 'TumaFresh',
  airtelCode: '*500*1*1*0000000000#',
  mtnCode: '*182*8*1*000000#',
  bkCode: '*334#',
  bkAccount: '00000-00000000-00',
}

export async function storeSettings(db = prisma) {
  const row = await db.storeSettings.findUnique({ where: { id: 'store' } })
  return serializeSettings(row)
}

export function serializeSettings(row) {
  return {
    ...(row ?? defaults),
    configured:
      !!row &&
      row.airtelCode !== defaults.airtelCode &&
      row.mtnCode !== defaults.mtnCode &&
      row.bkAccount !== defaults.bkAccount,
  }
}

// Each deduction and its movement are committed with the order or stock edit.
export async function moveBatch(db, productId, batch, qty, reason, expected) {
  const result = await db.batch.updateMany({
    where: {
      id: batch,
      productId,
      qty: expected ?? { gte: Math.max(0, -qty) },
    },
    data: { qty: { increment: qty } },
  })
  if (result.count !== 1)
    throw conflict('This batch has changed or has insufficient stock. Refresh the stock overview.')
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
}

export async function takeStock(db, productId, quantity, reason, lots) {
  const available =
    lots ??
    (await db.batch.findMany({
      where: { productId, qty: { gt: 0 }, expires: { gte: kigaliDay() } },
      orderBy: [{ expires: 'asc' }, { id: 'asc' }],
    }))
  const allocations = []
  let left = quantity
  for (const batch of available) {
    const qty = Math.min(left, batch.qty)
    await moveBatch(db, productId, batch.id, -qty, reason, batch.qty)
    allocations.push({ productId, batch: batch.id, qty })
    left -= qty
    if (!left) break
  }
  if (left) throw conflict('Insufficient unexpired stock. Review inventory before confirming.')
  return allocations
}
