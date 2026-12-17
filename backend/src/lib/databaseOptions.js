// Give a cold database time to connect, including when a second lookup is waiting in the pool.
export function databaseOptions(url = process.env.DATABASE_URL) {
  if (!url) return {}
  if (!URL.canParse(url)) return { datasourceUrl: url }
  const db = new URL(url)
  if (!['postgresql:', 'postgres:'].includes(db.protocol)) return { datasourceUrl: url }
  if (!db.searchParams.has('connect_timeout')) db.searchParams.set('connect_timeout', '15')
  if (!db.searchParams.has('pool_timeout')) db.searchParams.set('pool_timeout', '20')
  return { datasourceUrl: db.href }
}
