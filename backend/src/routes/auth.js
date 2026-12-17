import express from 'express'
import { upload } from '../middleware/upload.js'
import bcrypt from 'bcryptjs'
import {
  signUpSchema,
  signInSchema,
  profileSchema,
  passwordChangeSchema,
  addressSchema,
} from '../validation/accounts.js'
import { prisma } from '../lib/prisma.js'
import {
  deleteFromCloudinary,
  uploadBufferToCloudinary,
  uploadDataUrlToCloudinary,
} from '../lib/cloudinary.js'
import {
  TOKEN_COOKIE,
  clearCookieOptions,
  cookieOptions,
  optionalAccount,
  requireAccount,
  requireAuth,
  sanitizeUser,
  signToken,
} from '../middleware/auth.js'

const router = express.Router()

function splitName(fullName) {
  const parts = fullName.trim().split(/\s+/)
  const lastName = parts.length > 1 ? parts.pop() : ''
  return { firstName: parts.join(' '), lastName }
}

function cleanMultipart(req, preserveEmpty = []) {
  const body = { ...(req.body || {}) }
  if (req.is('multipart/form-data') || req.file) {
    for (const [k, v] of Object.entries(body)) {
      if (v === '' && !preserveEmpty.includes(k)) delete body[k]
    }
  }
  return body
}

router.post('/signup', upload.single('photo'), async (req, res, next) => {
  try {
    const parsed = signUpSchema.safeParse(cleanMultipart(req, ['email']))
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

router.get('/me', optionalAccount, (req, res) => {
  return res.json({ user: sanitizeUser(req.user) })
})

router.post('/signout', (_req, res) => {
  res.clearCookie(TOKEN_COOKIE, clearCookieOptions())
  return res.json({ ok: true })
})

router.patch('/profile', requireAccount, upload.single('photo'), async (req, res, next) => {
  try {
    const parsed = profileSchema.safeParse(cleanMultipart(req, ['email', 'emergencyPhone', 'emergencyName', 'relationship', 'lastName']))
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

router.patch('/password', requireAccount, async (req, res, next) => {
  try {
    const parsed = passwordChangeSchema.safeParse(req.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return res.status(400).json({ field: issue.path[0], message: issue.message })
    }

    const valid = await bcrypt.compare(parsed.data.currentPassword, req.user.passwordHash)
    if (!valid) {
      return res
        .status(401)
        .json({ field: 'currentPassword', message: 'Current password is incorrect.' })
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

async function sendAddresses(req, res) {
  const addresses = await prisma.address.findMany({
    where: { userId: req.user.id },
    orderBy: { updatedAt: 'desc' },
  })
  res.json({ addresses })
}
router.get('/addresses', requireAccount, (req, res) => res.json({ addresses: req.user.addresses }))
router.get('/addresses/:id', requireAccount, (req, res) => {
  const address = req.user.addresses.find((a) => a.id === req.params.id)
  if (!address) return res.status(404).json({ message: 'Address not found.' })
  res.json({ address })
})
router.post('/addresses', requireAuth, async (req, res) => {
  await prisma.address.create({ data: { ...addressSchema.parse(req.body), userId: req.user.id } })
  await sendAddresses(req, res)
})
router.put('/addresses/:id', requireAccount, async (req, res) => {
  if (!req.user.addresses.some((a) => a.id === req.params.id))
    return res.status(404).json({ message: 'Address not found.' })
  await prisma.address.update({
    where: { id: req.params.id, userId: req.user.id },
    data: addressSchema.parse(req.body),
  })
  await sendAddresses(req, res)
})
router.delete('/addresses/:id', requireAccount, async (req, res) => {
  if (!req.user.addresses.some((a) => a.id === req.params.id))
    return res.status(404).json({ message: 'Address not found.' })
  await prisma.address.delete({ where: { id: req.params.id, userId: req.user.id } })
  await sendAddresses(req, res)
})

export default router
