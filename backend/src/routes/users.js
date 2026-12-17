import express from 'express'
import { upload } from '../middleware/upload.js'
import bcrypt from 'bcryptjs'
import { createUserSchema, updateUserSchema } from '../validation/accounts.js'
import { prisma } from '../lib/prisma.js'
import { deleteFromCloudinary, uploadBufferToCloudinary } from '../lib/cloudinary.js'
import { requireAdmin, requireAuth, sanitizeUser } from '../middleware/auth.js'

const router = express.Router()

function splitName(fullName) {
  const parts = fullName.trim().split(/\s+/)
  const lastName = parts.length > 1 ? parts.pop() : ''
  return { firstName: parts.join(' '), lastName }
}

function adminRoleIdFor(role) {
  if (role === 'ADMIN') return 'manager'
  if (role === 'CLERK') return 'clerk'
  return null
}

router.use(requireAuth, requireAdmin, (req, res, next) => {
  if (req.user.role !== 'ADMIN')
    return res.status(403).json({ message: 'Only administrators can manage accounts.' })
  next()
})

router.get('/', async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      include: { addresses: { orderBy: { createdAt: 'desc' } } },
    })
    res.json({ users: users.map(sanitizeUser) })
  } catch (error) {
    next(error)
  }
})

router.get('/:id', async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.params.id },
    include: { addresses: { orderBy: { createdAt: 'desc' } } },
  })
  if (!user) return res.status(404).json({ message: 'User not found.' })
  res.json({ user: sanitizeUser(user) })
})

function cleanMultipart(req, preserveEmpty = []) {
  const body = { ...(req.body || {}) }
  if (req.is('multipart/form-data') || req.file) {
    for (const [k, v] of Object.entries(body)) {
      if (v === '' && !preserveEmpty.includes(k)) delete body[k]
    }
  }
  return body
}

router.post('/', upload.single('photo'), async (req, res, next) => {
  try {
    const parsed = createUserSchema.safeParse(cleanMultipart(req, ['email']))
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return res.status(400).json({ field: issue.path[0], message: issue.message })
    }

    const { name, username, phone, country, role, password } = parsed.data
    const cleanEmail = parsed.data.email ? parsed.data.email.toLowerCase() : null

    const dupUsername = await prisma.user.findFirst({
      where: { username: { equals: username, mode: 'insensitive' } },
      select: { id: true },
    })
    if (dupUsername) {
      return res.status(409).json({ field: 'username', message: 'This username is already in use.' })
    }

    if (cleanEmail) {
      const dupEmail = await prisma.user.findFirst({
        where: { email: { equals: cleanEmail, mode: 'insensitive' } },
        select: { id: true },
      })
      if (dupEmail) {
        return res.status(409).json({ field: 'email', message: 'This email is already in use.' })
      }
    }

    let photoUrl = null
    let photoPublicId = null
    if (req.file) {
      const uploaded = await uploadBufferToCloudinary(req.file.buffer, 'tumafresh/profiles')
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
        role,
        adminRoleId: adminRoleIdFor(role),
        photoUrl,
        photoPublicId,
        passwordHash,
      },
      include: { addresses: true },
    })

    res.status(201).json({ user: sanitizeUser(user) })
  } catch (error) {
    next(error)
  }
})

router.patch('/:id', upload.single('photo'), async (req, res, next) => {
  try {
    const { id } = req.params
    const existing = await prisma.user.findUnique({ where: { id } })
    if (!existing) return res.status(404).json({ message: 'User not found.' })

    const parsed = updateUserSchema.safeParse(
      cleanMultipart(req, ['email', 'lastName', 'emergencyName', 'relationship', 'emergencyPhone']),
    )
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return res.status(400).json({ field: issue.path[0], message: issue.message })
    }

    const data = parsed.data
    if (id === req.user.id && data.role && data.role !== req.user.role) {
      return res.status(400).json({ field: 'role', message: 'You cannot change your own role.' })
    }

    const updates = {}

    if (data.username !== undefined) {
      const dup = await prisma.user.findFirst({
        where: { id: { not: id }, username: { equals: data.username, mode: 'insensitive' } },
        select: { id: true },
      })
      if (dup) {
        return res.status(409).json({ field: 'username', message: 'This username is already in use.' })
      }
      updates.username = data.username
    }

    if (data.email !== undefined) {
      const cleanEmail = data.email ? data.email.toLowerCase() : null
      if (cleanEmail) {
        const dup = await prisma.user.findFirst({
          where: { id: { not: id }, email: { equals: cleanEmail, mode: 'insensitive' } },
          select: { id: true },
        })
        if (dup) {
          return res.status(409).json({ field: 'email', message: 'This email is already in use.' })
        }
      }
      updates.email = cleanEmail
    }

    // The editor can send the full name and its parts together. Preserve unchanged name boundaries.
    const firstName = data.firstName ?? existing.firstName ?? ''
    const lastName = data.lastName ?? existing.lastName ?? ''
    if (firstName !== (existing.firstName ?? '') || lastName !== (existing.lastName ?? '')) {
      const name = [firstName, lastName].filter(Boolean).join(' ')
      if (!firstName || name.length < 2) {
        return res.status(400).json({ field: 'firstName', message: 'Enter a valid first name.' })
      }
      Object.assign(updates, { name, firstName, lastName })
    } else if (data.name !== undefined && data.name !== existing.name) {
      const { firstName, lastName } = splitName(data.name)
      updates.name = data.name
      updates.firstName = firstName
      updates.lastName = lastName
    }

    if (data.phone !== undefined) updates.phone = data.phone
    if (data.country !== undefined) updates.country = data.country
    for (const key of ['emergencyName', 'relationship', 'emergencyPhone']) {
      if (data[key] !== undefined) updates[key] = data[key] || null
    }
    if (data.role !== undefined && data.role !== existing.role) {
      updates.role = data.role
      updates.adminRoleId = adminRoleIdFor(data.role)
    }
    if (data.password) {
      updates.passwordHash = await bcrypt.hash(data.password, 10)
    }

    if (req.file) {
      const uploaded = await uploadBufferToCloudinary(req.file.buffer, 'tumafresh/profiles')
      await deleteFromCloudinary(existing.photoPublicId)
      updates.photoUrl = uploaded.url
      updates.photoPublicId = uploaded.publicId
    } else if (data.removePhoto === true || data.removePhoto === 'true') {
      await deleteFromCloudinary(existing.photoPublicId)
      updates.photoUrl = null
      updates.photoPublicId = null
    }

    const updated = await prisma.user.update({
      where: { id },
      data: updates,
      include: { addresses: { orderBy: { createdAt: 'desc' } } },
    })

    res.json({ user: sanitizeUser(updated) })
  } catch (error) {
    next(error)
  }
})

router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params
    if (id === req.user.id) {
      return res.status(400).json({ message: 'You cannot delete your own active account.' })
    }
    const existing = await prisma.user.findUnique({ where: { id } })
    if (!existing) return res.status(404).json({ message: 'User not found.' })

    await deleteFromCloudinary(existing.photoPublicId)
    await prisma.user.delete({ where: { id } })
    res.json({ ok: true, id })
  } catch (error) {
    next(error)
  }
})

export default router
