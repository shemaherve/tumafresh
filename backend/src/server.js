import 'dotenv/config'
import { app } from './app.js'
import { prisma } from './lib/prisma.js'

const port = Number(process.env.PORT) || 5000
// Start connecting while Vite is serving the first page.
prisma.$connect().catch((error) => console.error('Database connection failed', error.errorCode))
const server = app.listen(port, () => {
  console.log('======== TUMAFRESH BACKEND IS RUNNING   100%    =====')
  console.log(`TumaFresh backend running on http://localhost:${port}`)
  console.log(`Swagger UI available at http://localhost:${port}/api-docs`)
})
server.keepAliveTimeout = 65000
server.headersTimeout = 66000
