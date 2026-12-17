import { z } from 'zod'

export const phoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[ ()-]/g, ''))
  .pipe(z.string().regex(/^\+?\d{7,15}$/, 'Enter a valid phone number.'))

export const signUpSchema = z.object({
  name: z.string().trim().min(2, 'Enter at least two characters.'),
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{3,32}$/, 'Use 3-32 letters, numbers, dots, hyphens or underscores.'),
  email: z.string().trim().email('Enter a valid email address.').or(z.literal('')).optional(),
  phone: phoneSchema,
  country: z.string().trim().min(2, 'Select your country.').default('Rwanda'),
  password: z.string().min(8, 'Use at least 8 characters.'),
  photoDataUrl: z
    .string()
    .regex(/^data:image\/(png|jpeg|webp);base64,/)
    .or(z.literal(''))
    .optional(),
})

export const signInSchema = z.object({
  username: z.string().trim().min(1, 'Enter your username or email.'),
  password: z.string().min(1, 'Enter your password.'),
})

export const profileSchema = z.object({
  firstName: z.string().trim().min(1).max(60).optional(),
  lastName: z.string().trim().max(60).optional(),
  name: z.string().trim().min(2).max(120).optional(),
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{3,32}$/, 'Use 3-32 letters, numbers, dots, hyphens or underscores.')
    .optional(),
  phone: phoneSchema.optional(),
  email: z.string().trim().email('Enter a valid email address.').or(z.literal('')).optional(),
  country: z.string().trim().min(2).max(80).optional(),
  emergencyName: z.string().trim().max(100).optional(),
  relationship: z.string().trim().max(50).optional(),
  emergencyPhone: phoneSchema.or(z.literal('')).optional(),
  removePhoto: z.union([z.boolean(), z.literal('true'), z.literal('false')]).optional(),
  photoDataUrl: z
    .string()
    .regex(/^data:image\/(png|jpeg|webp);base64,/)
    .or(z.literal(''))
    .optional(),
})

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.'),
  newPassword: z.string().min(8, 'Use at least 8 characters for the new password.'),
})

export const roleSchema = z.enum(['CUSTOMER', 'ADMIN', 'CLERK'])

export const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Enter at least two characters.'),
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{3,32}$/, 'Use 3-32 letters, numbers, dots, hyphens or underscores.'),
  email: z.string().trim().email('Enter a valid email address.').or(z.literal('')).optional(),
  phone: phoneSchema,
  country: z.string().trim().min(2, 'Enter a country.').default('Rwanda'),
  role: roleSchema.default('CUSTOMER'),
  password: z.string().min(8, 'Use at least 8 characters.'),
})

export const updateUserSchema = z.object({
  name: z.string().trim().min(2, 'Enter at least two characters.').optional(),
  firstName: z.string().trim().max(60).optional(),
  lastName: profileSchema.shape.lastName,
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{3,32}$/, 'Use 3-32 letters, numbers, dots, hyphens or underscores.')
    .optional(),
  email: z.string().trim().email('Enter a valid email address.').or(z.literal('')).optional(),
  phone: phoneSchema.optional(),
  country: z.string().trim().min(2, 'Enter a country.').optional(),
  role: roleSchema.optional(),
  emergencyName: profileSchema.shape.emergencyName,
  relationship: profileSchema.shape.relationship,
  emergencyPhone: profileSchema.shape.emergencyPhone,
  password: z.string().min(8, 'Use at least 8 characters.').or(z.literal('')).optional(),
  removePhoto: z.union([z.boolean(), z.literal('true'), z.literal('false')]).optional(),
})

export const addressSchema = z.object({
  province: z.string().trim().min(1),
  district: z.string().trim().min(1),
  sector: z.string().trim().min(1),
  cell: z.string().optional(),
  village: z.string().optional(),
  address: z.string().trim().min(2).max(200),
})
