import { z } from 'zod'

export const productSchema = z.object({
  name: z.string().trim().min(1, 'Enter a product name.'),
  sku: z.string().trim().min(1, 'Enter a SKU.'),
  category: z.string().trim().optional().default(''),
  supplier: z.string().trim().optional().default(''),
  origin: z.string().trim().min(1, 'Enter product origin.'),
  unit: z.string().trim().min(1, 'Enter selling unit.'),
  price: z.coerce.number().int().min(1, 'Price must be at least 1 RWF.').max(2147483647),
  cost: z.coerce.number().int().min(0).max(2147483647),
  previous: z.coerce.number().int().min(0).max(2147483647).nullable().optional(),
  minimum: z.coerce.number().int().min(0).max(2147483647).default(8),
  stock: z.coerce.number().int().min(0).max(100000000).optional(),
  expectedStock: z.number().int().nonnegative().optional(),
  expires: z.string().date().optional(),
  active: z.boolean().default(true),
  seasonal: z.boolean().default(false),
  storage: z.string().trim().min(1, 'Enter storage instructions.'),
  description: z.string().trim().min(1, 'Enter a description.'),
  images: z.array(z.string()).min(1, 'Choose at least one product image.'),
})

export const categorySchema = z.object({
  name: z.string().trim().min(1, 'Enter a category name.'),
  title: z.string().trim().min(1, 'Enter a shop heading.'),
  color: z.string().trim().optional().default('#eef6df'),
  image: z.string().trim().optional(),
})

export const supplierSchema = z.object({
  name: z.string().trim().min(2, 'Enter supplier name.'),
  phone: z
    .string()
    .trim()
    .regex(/^(?:\+?250|0)7\d{8}$/, 'Use 07XXXXXXXX or +2507XXXXXXXX.'),
  location: z.string().trim().optional(),
  province: z.string().trim().optional().nullable(),
  district: z.string().trim().optional().nullable(),
  sector: z.string().trim().optional().nullable(),
  cell: z.string().trim().optional().nullable(),
  village: z.string().trim().optional().nullable(),
  address: z.string().trim().optional().nullable(),
  notes: z.string().trim().max(200).optional().nullable(),
})

export const stockSchema = z.object({
  product: z.string().min(1),
  batch: z.string().trim().min(1).max(80),
  qty: z
    .number()
    .int()
    .min(-1000000)
    .max(1000000)
    .refine((n) => n !== 0, 'Enter a non-zero quantity.'),
  reason: z.string().trim().min(1).max(100),
  expected: z.number().int().nonnegative().optional(),
  dates: z.object({ received: z.string().date(), expires: z.string().date() }).optional(),
})

export const bulkSchema = z.object({
  ids: z.array(z.string().min(1)).min(1).max(1000),
  action: z.enum(['archive', 'delete']),
})
export const productFilters = z.object({
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().min(1).optional(),
  supplier: z.string().trim().min(1).optional(),
  inStock: z.enum(['true', 'false']).optional(),
})
export const adminProductFilters = productFilters.extend({
  active: z.enum(['true', 'false']).optional(),
})
export const stockFilters = z.object({ product: z.string().trim().min(1).optional() })
export const catalogFilters = z.object({ movements: z.enum(['true', 'false']).optional() })
