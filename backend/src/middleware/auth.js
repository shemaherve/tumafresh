import jwt from 'jsonwebtoken'
import { prisma } from '../lib/prisma.js'

export const TOKEN_COOKIE = 'tumafresh_token'

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  })
}

export function cookieOptions() {
  const crossSite = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL)
  return {
    httpOnly: true,
    sameSite: crossSite ? 'none' : 'lax',
    secure: crossSite,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  }
}

export function clearCookieOptions() {
  const { maxAge: _maxAge, ...options } = cookieOptions()
  return options
}

export function sanitizeUser(user) {
  if (!user) return null
  return {
    id: user.id,
    name: user.name,
    firstName: user.firstName || '',
    lastName: user.lastName || '',
    username: user.username,
    email: user.email || '',
    phone: user.phone,
    country: user.country,
    photo: user.photoUrl || '',
    role: user.role,
    adminRoleId: user.adminRoleId || null,
    isAdmin: user.role === 'ADMIN' || user.role === 'CLERK',
    emergencyName: user.emergencyName || '',
    relationship: user.relationship || '',
    emergencyPhone: user.emergencyPhone || '',
    addresses: user.addresses || [],
    createdAt: user.createdAt,
  }
}

export function extractToken(req) {
  const header = req.headers.authorization
  if (header && header.startsWith('Bearer ')) return header.slice(7).trim()
  if (req.cookies?.[TOKEN_COOKIE]) return req.cookies[TOKEN_COOKIE]
  return null
}

function invalidSession(res, message) {
  res.clearCookie(TOKEN_COOKIE, clearCookieOptions())
  res.set('WWW-Authenticate', 'Bearer error="invalid_token"')
  return res.status(401).json({ message })
}

// Authorize against the current database role on every request. Only the account
// routes need the full profile and address list.
export function requireAuth(req, res, next) {
  return authenticate(req, res, next, { select: { id: true, role: true } })
}

export function requireAccount(req, res, next) {
  return authenticate(req, res, next, { include: { addresses: { orderBy: { createdAt: 'desc' } } } })
}

export function optionalAccount(req, res, next) {
  return extractToken(req) ? requireAccount(req, res, next) : next()
}

async function authenticate(req, res, next, fields) {
  try {
    const token = extractToken(req)
    if (!token) {
      res.set('WWW-Authenticate', 'Bearer')
      return res.status(401).json({ message: 'Authentication required.' })
    }
    const payload = jwt.verify(token, process.env.JWT_SECRET)
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      ...fields,
    })
    if (!user) return invalidSession(res, 'Session is no longer valid.')
    req.user = user
    next()
  } catch (error) {
    if (!['JsonWebTokenError', 'TokenExpiredError', 'NotBeforeError'].includes(error.name))
      return next(error)
    return invalidSession(res, 'Invalid or expired session.')
  }
}

export function optionalAuth(req, res, next) {
  if (!extractToken(req)) return next()
  return requireAuth(req, res, next)
}

export function requireAdmin(req, res, next) {
  if (!req.user || (req.user.role !== 'ADMIN' && req.user.role !== 'CLERK')) {
    return res.status(403).json({ message: 'Administrator access required.' })
  }
  next()
}
