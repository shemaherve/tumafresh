import { useState } from 'react'
import { Link } from 'react-router-dom'
import { faArrowRight, faLocationDot } from '@fortawesome/free-solid-svg-icons'
import { Crumbs, Icon, Empty, More, Search } from '@/components/common/Shared'
import { useCatalog, useShop } from '@/stores/shop'
import { matches } from '@/utils/format'

export default function Suppliers() {
  const suppliers = useShop((s) => s.suppliers)
  const products = useCatalog()
  const [term, setTerm] = useState('')
  const bySupplier = new Map()
  for (const item of products) {
    if (!item.active || !item.supplier) continue
    if (!bySupplier.has(item.supplier)) bySupplier.set(item.supplier, [])
    bySupplier.get(item.supplier).push(item)
  }
  const results = suppliers.filter((s) => matches(term, s.name, s.location, s.district, s.province))
  return (
    <div className="wrap page">
      <Crumbs items={[['Home', '/'], ['Shop']]} />
      <div className="between flex-wrap mb-7 gap-5">
        <div>
          <h1>Shop by supplier</h1>
          <p className="mt-2">Browse products from farms and suppliers across Rwanda.</p>
        </div>
        <Search
          aria-label="Search suppliers"
          placeholder="Supplier or location"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {results.map((s) => {
          const items = bySupplier.get(s.id) || []
          const body = (
            <>
              <div className="supplier-images">
                {items.slice(0, 3).map((p) => (
                  <img key={p.id} loading="lazy" src={p.images[0]} alt={p.name} />
                ))}
                {!items.length && <span className="text-dim text-sm">No products listed yet</span>}
              </div>
              <div className="p-5 flex flex-col flex-1 gap-2">
                <h3>{s.name}</h3>
                <p className="flex gap-2 items-center text-sm">
                  <Icon icon={faLocationDot} className="text-primary" />
                  {s.district || s.location || s.province || 'Rwanda'}
                </p>
                {items.length > 0 && (
                  <span className="between text-primary text-sm font-semibold mt-auto pt-3">
                    {items.length} {items.length === 1 ? 'product' : 'products'}
                    <Icon icon={faArrowRight} />
                  </span>
                )}
              </div>
            </>
          )
          return items.length ? (
            <Link key={s.id} to={'/shop?supplier=' + encodeURIComponent(s.id)} className="supplier-card">
              {body}
            </Link>
          ) : (
            <article key={s.id} className="supplier-card">
              {body}
            </article>
          )
        })}
        {!results.length && (
          <Empty title="No suppliers found">
            <More to="/shop">Browse all products</More>
          </Empty>
        )}
      </div>
    </div>
  )
}
