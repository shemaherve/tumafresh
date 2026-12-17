import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import { prisma } from './lib/prisma.js'
import authRoutes from './routes/auth.js'
import uploadRoutes from './routes/upload.js'
import usersRoutes from './routes/users.js'
import orderRoutes from './routes/orders.js'
import catalogRoutes from './routes/catalog.js'

export const app = express()
app.disable('x-powered-by')

const configuredOrigins = (process.env.CLIENT_URL || process.env.FRONTEND_URL || '')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean)

const allowedOrigins = [
  ...new Set([
    'https://tumafresh.vercel.app',
    'https://tmfbackend.vercel.app',
    'http://localhost:5173',
    ...configuredOrigins,
  ]),
]

const localOriginPattern =
  /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/i

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true)
      const cleanOrigin = origin.replace(/\/+$/, '')
      const allowLocal =
        process.env.NODE_ENV !== 'production' &&
        !process.env.VERCEL &&
        localOriginPattern.test(cleanOrigin)
      if (allowedOrigins.includes(cleanOrigin) || allowLocal) return callback(null, true)
      callback(Object.assign(new Error('Origin not allowed by CORS'), { status: 403 }))
    },
    credentials: true,
  }),
)
app.use(express.json({ limit: '25mb' }))
app.use(cookieParser())

app.get('/api/health', async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`
    res.json({ ok: true, database: 'connected' })
  } catch (error) {
    next(error)
  }
})

export const mounts = [
  ['/api/auth', authRoutes],
  ['/api/uploads', uploadRoutes],
  ['/api/users', usersRoutes],
  ['/api', catalogRoutes],
  ['/api', orderRoutes],
]
for (const [prefix, router] of mounts) app.use(prefix, router)
// Keep Swagger assets and spec generation off the storefront's cold-start path.
app.use(async (req, res, next) => {
  const { documentation } = await import('./docs/router.js')
  return documentation(req, res, next)
})
app.use('/api', (_req, res) => res.status(404).json({ message: 'API endpoint not found.' }))

app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed')
    return res.status(400).json({ message: 'Malformed JSON body.' })
  if (err.name === 'ZodError') return res.status(400).json({ message: err.issues[0].message })
  if (err.code === 'P2002') return res.status(409).json({ message: 'This record already exists.' })
  if (err.code === 'P2003')
    return res.status(409).json({ message: 'The related record changed. Refresh and try again.' })
  if (['P2025', 'P2034'].includes(err.code))
    return res.status(409).json({ message: 'The record changed. Refresh and try again.' })
  const status =
    err.code === 'LIMIT_FILE_SIZE' ? 413 : err.status || (err.name === 'MulterError' ? 400 : 500)
  if (status >= 500) console.error(err.name, err.code || 'Server error')
  const message =
    err.code === 'LIMIT_FILE_SIZE'
      ? 'Image must be 8 MB or smaller.'
      : status >= 500
        ? 'The store is temporarily unavailable. Please retry.'
        : err.message
  res.status(status).json({ message })
})
