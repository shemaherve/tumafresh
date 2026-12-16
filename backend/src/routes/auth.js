import express from 'express'
import multer from 'multer'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '../lib/prisma.js'
import {
  deleteFromCloudinary,
  uploadBufferToCloudinary,
  uploadDataUrlToCloudinary,
} from '../lib/cloudinary.js'
import {
  TOKEN_COOKIE,
  cookieOptions,
  requireAuth,
  sanitizeUser,
  signToken,
} from '../middleware/auth.js'

const router = express.Router()

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter(_req, file, cb) {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) return cb(null, true)
    cb(new Error('Choose a JPG, PNG or WebP image up to 8 MB.'))
  },
})

const phoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[ ()-]/g, ''))
  .pipe(z.string().regex(/^\+?\d{7,15}$/, 'Enter a valid phone number.'))

const signUpSchema = z.object({
  name: z.string().trim().min(2, 'Enter at least two characters.'),
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{3,32}$/, 'Use 3-32 letters, numbers, dots, hyphens or underscores.'),
  email: z.string().trim().email('Enter a valid email address.').optional().or(z.literal('')),
  phone: phoneSchema,
  country: z.string().trim().min(2, 'Select your country.').default('Rwanda'),
  password: z.string().min(8, 'Use at least 8 characters.'),
  photoDataUrl: z.string().optional(),
})

const signInSchema = z.object({
  username: z.string().trim().min(1, 'Enter your username or email.'),
  password: z.string().min(1, 'Enter your password.'),
})

const profileSchema = z.object({
  firstName: z.string().trim().min(1).max(60).optional(),
  lastName: z.string().trim().max(60).optional(),
  name: z.string().trim().min(2).max(120).optional(),
  username: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]{3,32}$/, 'Use 3-32 letters, numbers, dots, hyphens or underscores.')
    .optional(),
  phone: phoneSchema.optional(),
  email: z.string().trim().email('Enter a valid email address.').optional().or(z.literal('')),
  country: z.string().trim().min(2).max(80).optional(),
  emergencyName: z.string().trim().max(100).optional(),
  relationship: z.string().trim().max(50).optional(),
  emergencyPhone: phoneSchema.optional().or(z.literal('')),
  removePhoto: z.union([z.boolean(), z.literal('true'), z.literal('false')]).optional(),
  photoDataUrl: z.string().optional(),
})

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.'),
  newPassword: z.string().min(8, 'Use at least 8 characters for the new password.'),
})

function splitName(fullName) {
  const parts = fullName.trim().split(/\s+/)
  const lastName = parts.length > 1 ? parts.pop() : ''
  return { firstName: parts.join(' '), lastName }
}

router.post('/signup', upload.single('photo'), async (req, res, next) => {
  try {
    const parsed = signUpSchema.safeParse(req.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return res.status(400).json({
        field: issue.path[0],
        message: issue.message,
      })
    }

    const { name, username, phone, country, password, photoDataUrl } = parsed.data
    const cleanEmail = parsed.data.email ? parsed.data.email.toLowerCase() : null

    const existingUsername = await prisma.user.findFirst({
      where: { username: { equals: username, mode: 'insensitive' } },
      select: { id: true },
    })
    if (existingUsername) {
      return res.status(409).json({
        field: 'username',
        message: 'This username is already in use.',
      })
    }

    if (cleanEmail) {
      const existingEmail = await prisma.user.findFirst({
        where: { email: { equals: cleanEmail, mode: 'insensitive' } },
        select: { id: true },
      })
      if (existingEmail) {
        return res.status(409).json({
          field: 'email',
          message: 'This email is already in use.',
        })
      }
    }

    let photoUrl = null
    let photoPublicId = null
    if (req.file) {
      const uploaded = await uploadBufferToCloudinary(req.file.buffer, 'tumafresh/profiles')
      photoUrl = uploaded.url
      photoPublicId = uploaded.publicId
    } else if (photoDataUrl && photoDataUrl.startsWith('data:image/')) {
      const uploaded = await uploadDataUrlToCloudinary(photoDataUrl, 'tumafresh/profiles')
      photoUrl = uploaded.url
      photoPublicId = uploaded.publicId
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const { firstName, lastName } = splitName(name)

    const user = await prisma.user.create({
      data: {
        name,
        firstName,
        lastName,
        username,
        email: cleanEmail,
        phone,
        country,
        photoUrl,
        photoPublicId,
        passwordHash,
        role: 'CUSTOMER',
      },
      include: { addresses: true },
    })

    const token = signToken(user)
    res.cookie(TOKEN_COOKIE, token, cookieOptions())
    return res.status(201).json({ user: sanitizeUser(user), token })
  } catch (error) {
    next(error)
  }
})

router.post('/signin', async (req, res, next) => {
  try {
    const parsed = signInSchema.safeParse(req.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return res.status(400).json({ field: issue.path[0], message: issue.message })
    }

    const identifier = parsed.data.username
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { username: { equals: identifier, mode: 'insensitive' } },
          { email: { equals: identifier, mode: 'insensitive' } },
        ],
      },
      include: { addresses: { orderBy: { createdAt: 'desc' } } },
    })

    if (!user) {
      return res.status(401).json({ message: 'Invalid username or password.' })
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash)
    if (!valid) {
      return res.status(401).json({ message: 'Invalid username or password.' })
    }

    const token = signToken(user)
    res.cookie(TOKEN_COOKIE, token, cookieOptions())
    return res.json({ user: sanitizeUser(user), token })
  } catch (error) {
    next(error)
  }
})

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: sanitizeUser(req.user) })
})

router.post('/signout', (_req, res) => {
  res.clearCookie(TOKEN_COOKIE, { path: '/' })
  return res.json({ ok: true })
})

router.patch('/profile', requireAuth, upload.single('photo'), async (req, res, next) => {
  try {
    const parsed = profileSchema.safeParse(req.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return res.status(400).json({ field: issue.path[0], message: issue.message })
    }

    const data = parsed.data
    const updates = {}

    if (data.username !== undefined) {
      const conflict = await prisma.user.findFirst({
        where: {
          id: { not: req.user.id },
          username: { equals: data.username, mode: 'insensitive' },
        },
        select: { id: true },
      })
      if (conflict) {
        return res.status(409).json({ field: 'username', message: 'This username is already in use.' })
      }
      updates.username = data.username
    }

    if (data.email !== undefined) {
      const cleanEmail = data.email ? data.email.toLowerCase() : null
      if (!cleanEmail && req.user.email) {
        return res.status(400).json({ field: 'email', message: 'Enter your email address.' })
      }
      if (cleanEmail) {
        const conflict = await prisma.user.findFirst({
          where: {
            id: { not: req.user.id },
            email: { equals: cleanEmail, mode: 'insensitive' },
          },
          select: { id: true },
        })
        if (conflict) {
          return res.status(409).json({ field: 'email', message: 'This email is already in use.' })
        }
      }
      updates.email = cleanEmail
    }

    if (data.firstName !== undefined || data.lastName !== undefined) {
      const firstName = data.firstName ?? req.user.firstName ?? ''
      const lastName = data.lastName ?? req.user.lastName ?? ''
      updates.firstName = firstName
      updates.lastName = lastName
      updates.name = [firstName, lastName].filter(Boolean).join(' ') || req.user.name
    } else if (data.name !== undefined) {
      const { firstName, lastName } = splitName(data.name)
      updates.name = data.name
      updates.firstName = firstName
      updates.lastName = lastName
    }

    if (data.phone !== undefined) updates.phone = data.phone
    if (data.country !== undefined) updates.country = data.country
    if (data.emergencyName !== undefined) updates.emergencyName = data.emergencyName
    if (data.relationship !== undefined) updates.relationship = data.relationship
    if (data.emergencyPhone !== undefined) updates.emergencyPhone = data.emergencyPhone

    if (req.file) {
      const uploaded = await uploadBufferToCloudinary(req.file.buffer, 'tumafresh/profiles')
      await deleteFromCloudinary(req.user.photoPublicId)
      updates.photoUrl = uploaded.url
      updates.photoPublicId = uploaded.publicId
    } else if (data.photoDataUrl && data.photoDataUrl.startsWith('data:image/')) {
      const uploaded = await uploadDataUrlToCloudinary(data.photoDataUrl, 'tumafresh/profiles')
      await deleteFromCloudinary(req.user.photoPublicId)
      updates.photoUrl = uploaded.url
      updates.photoPublicId = uploaded.publicId
    } else if (data.removePhoto === true || data.removePhoto === 'true') {
      await deleteFromCloudinary(req.user.photoPublicId)
      updates.photoUrl = null
      updates.photoPublicId = null
    }

    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: updates,
      include: { addresses: { orderBy: { createdAt: 'desc' } } },
    })

    return res.json({ user: sanitizeUser(updated) })
  } catch (error) {
    next(error)
  }
})

router.patch('/password', requireAuth, async (req, res, next) => {
  try {
    const parsed = passwordChangeSchema.safeParse(req.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return res.status(400).json({ field: issue.path[0], message: issue.message })
    }

    const valid = await bcrypt.compare(parsed.data.currentPassword, req.user.passwordHash)
    if (!valid) {
      return res.status(401).json({ field: 'currentPassword', message: 'Current password is incorrect.' })
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10)
    await prisma.user.update({
      where: { id: req.user.id },
      data: { passwordHash },
    })

    return res.json({ ok: true })
  } catch (error) {
    next(error)
  }
})

export default router
