import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import { prisma } from './lib/prisma.js'
import authRoutes from './routes/auth.js'
import uploadRoutes from './routes/upload.js'
import usersRoutes from './routes/users.js'
import catalogRoutes from './routes/catalog.js'

const app = express()
const port = Number(process.env.PORT) || 5000

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean)

const localOriginPattern =
  /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\]|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/i

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true)
      const cleanOrigin = origin.replace(/\/+$/, '')
      const allowLocal = process.env.NODE_ENV !== 'production' && localOriginPattern.test(cleanOrigin)
      if (allowedOrigins.includes(cleanOrigin) || allowLocal) return callback(null, true)
      callback(new Error('Origin not allowed by CORS'))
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

app.use('/api/auth', authRoutes)
app.use('/api/uploads', uploadRoutes)
app.use('/api/users', usersRoutes)
app.use('/api', catalogRoutes)

app.use((err, _req, res, _next) => {
  const status = err.status || (err.name === 'MulterError' ? 400 : 500)
  const message =
    err.code === 'LIMIT_FILE_SIZE'
      ? 'Image must be 8 MB or smaller.'
      : err.message || 'Internal server error.'
  if (status >= 500) console.error(err)
  res.status(status).json({ message })
})

app.listen(port, () => {
  console.log(`TumaFresh backend running on http://localhost:${port}`)
})
