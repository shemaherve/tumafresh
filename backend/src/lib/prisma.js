import { PrismaClient } from '@prisma/client'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'
import { databaseOptions } from './databaseOptions.js'

// Windows locks loaded DLLs. Use Prisma's installed engine during development
// so client generation can update its own copy while the watcher is running.
if (process.platform === 'win32' && process.env.NODE_ENV !== 'production') {
  const engine = fileURLToPath(
    new URL('../../node_modules/@prisma/engines/query_engine-windows.dll.node', import.meta.url),
  )
  if (existsSync(engine)) process.env.PRISMA_QUERY_ENGINE_LIBRARY ??= engine
}

export const prisma = new PrismaClient(databaseOptions())
