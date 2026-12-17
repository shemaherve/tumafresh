import { z } from 'zod'

export const phone = z
  .string()
  .trim()
  .regex(/^(?:\+?250|0)7\d{8}$/, 'Enter a valid Rwanda phone number.')
export const method = z.enum(['Airtel Money', 'MTN Mobile Money', 'BK (Bank of Kigali)'])
export const text = z.string().trim().min(1).max(200)
export const destination = z.object({
  province: text,
  district: text,
  sector: text,
  cell: z.string().max(200).optional(),
  village: z.string().max(200).optional(),
  address: text,
})
export const checkout = z.object({
  name: text,
  phone,
  email: z.string().trim().email().max(254),
  delivery: z.enum(['Delivery', 'Pickup']),
  time: text,
  instructions: z.string().max(300).default(''),
  method,
  cart: z
    .array(z.object({ id: text, qty: z.number().int().positive().max(1000000) }))
    .min(1)
    .max(200),
  coupon: z.enum(['', 'FRESH10']).default(''),
  total: z.number().int().positive().max(2147483647),
})

export const orderInput = z.discriminatedUnion('delivery', [
  checkout.extend({ delivery: z.literal('Pickup') }),
  checkout.merge(destination).extend({ delivery: z.literal('Delivery') }),
])
export const paymentInput = z.object({
  phone,
  method,
  receiptImage: z
    .string()
    .max(4000000, 'Choose a smaller receipt image.')
    .regex(/^data:image\/(webp|png|jpeg);base64,/, 'Upload a JPG, PNG or WebP receipt.'),
})
export const deliveryInput = z.object({ delivered: z.boolean() })
export const orderChange = z.discriminatedUnion('action', [
  z.object({ action: z.literal('approve') }),
  z.object({
    action: z.literal('progress'),
    status: z.enum(['Packing', 'Ready for dispatch', 'Delivered', 'Cancelled']),
  }),
  z.object({ action: z.literal('payment'), status: z.enum(['Failed', 'Successful', 'Refunded']) }),
  z.object({
    action: z.literal('dispatch'),
    motoNumber: z
      .string()
      .trim()
      .min(2)
      .max(30)
      .regex(/^[a-zA-Z0-9 -]+$/),
    riderPhone: phone.or(z.literal('')).optional(),
  }),
])
