import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Button, Select, Field, Empty, Crumbs, Pager, Failure, More } from '@/components/common/Shared'
import { Grid, Price, Quantity, Shelf, Wish } from '@/components/customer/Products'
import { useShop, useCatalog, useWishlist } from '@/stores/shop'
import { money, matches } from '@/utils/format'
const sortOptions = [
  ['new', 'Newest products'],
  ['popular', 'Popularity'],
  ['low', 'Lowest price'],
  ['high', 'Highest price'],
  ['seasonal', 'In season'],
  ['sales', 'Best sellers'],
].map(([id, name]) => ({ id, name }))
export default function Shop({ offers = false }) {
  const [params, setParams] = useSearchParams()
  const categories = useShop((s) => s.categories)
  const suppliers = useShop((s) => s.suppliers)
  const sales = useShop((s) => s.sales)
  const products = useCatalog()
  const {
    category = '',
    supplier = '',
    q = '',
    min = '',
    max = '',
    stock = '',
    sort = 'new',
  } = Object.fromEntries(params)
  function update(key, value) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next, { replace: true })
  }
  const selectedSupplier = suppliers.find((s) => s.id === supplier)
  const filtered = products.filter(
    (p) =>
      p.active &&
      (!offers || p.previous > p.price) &&
      (!category || p.category === category) &&
      (!supplier || p.supplier === supplier) &&
      (!q || matches(q, p.name, p.categoryName, p.origin)) &&
      p.price >= Number(min) &&
      (!max || p.price <= Number(max)) &&
      (!stock || p.stock) &&
      (sort !== 'seasonal' || p.seasonal),
  )
  if (sort !== 'new')
    filtered.sort((a, b) =>
      sort === 'low'
        ? a.price - b.price
        : sort === 'high'
          ? b.price - a.price
          : sort === 'sales'
            ? (sales[b.id] || 0) - (sales[a.id] || 0)
            : b.popularity - a.popularity,
    )
  const count = Math.ceil(filtered.length / 12),
    page = Math.max(1, Math.min(count, parseInt(params.get('page')) || 1))
  const title = offers
    ? 'Special offers'
    : q
      ? 'Results for “' + q + '”'
      : selectedSupplier?.name || categories.find((c) => c.id === category)?.title || 'Products'
  return (
    <div className="wrap page">
      <Crumbs
        items={
          selectedSupplier
            ? [['Home', '/'], ['Shop', '/supply'], [selectedSupplier.name]]
            : [['Home', '/'], [offers ? 'Offers' : 'Products']]
        }
      />
      <h1>{title}</h1>
      <div className="shop-layout">
        <aside>
          <details open={window.innerWidth > 760} className="panel filters">
            <summary className="font-semibold">Filters</summary>
            <div className="stack mt-5">
              <Field label="Supplier">
                <Select
                  placeholder="All suppliers"
                  options={suppliers}
                  value={supplier}
                  onChange={(e) => update('supplier', e.target.value)}
                />
              </Field>
              <Field label="Category">
                <Select
                  placeholder="All categories"
                  options={categories}
                  value={category}
                  onChange={(e) => update('category', e.target.value)}
                />
              </Field>
              <Field
                label="Search"
                type="search"
                placeholder="Product or origin"
                value={q}
                onChange={(e) => update('q', e.target.value)}
              />
              <div>
                <b className="text-sm">Price (RWF)</b>
                <div className="flex gap-2 mt-2">
                  {['min', 'max'].map((key) => (
                    <input
                      key={key}
                      aria-label={key + ' price'}
                      className="field"
                      type="number"
                      min={0}
                      placeholder={key === 'min' ? 'Min' : 'Max'}
                      value={key === 'min' ? min : max}
                      onChange={(e) => update(key, e.target.value)}
                    />
                  ))}
                </div>
              </div>
              <label>
                <input
                  type="checkbox"
                  checked={!!stock}
                  onChange={() => update('stock', stock ? '' : '1')}
                />{' '}
                In stock only
              </label>
              <Button variant="outline" onClick={() => setParams({})}>
                Clear filters
              </Button>
            </div>
          </details>
        </aside>
        <div className="min-w-0">
          <div className="between mb-5">
            <span>
              {filtered.length} {filtered.length === 1 ? 'product' : 'products'}
            </span>
            <div>
              <Select
                aria-label="Sort products"
                options={sortOptions}
                value={sort}
                onChange={(e) => update('sort', e.target.value)}
              />
            </div>
          </div>
          {filtered.length ? (
            <Grid items={filtered.slice((page - 1) * 12, page * 12)} />
          ) : (
            <Empty title="No products match your filters">
              <Button onClick={() => setParams({})}>Clear filters</Button>
            </Empty>
          )}
          <Pager
            page={page}
            count={count}
            onChange={(n) => {
              update('page', n)
              window.scrollTo(0, 0)
            }}
          />
        </div>
      </div>
    </div>
  )
}
export function Details() {
  const { id } = useParams(),
    products = useCatalog(),
    p = products.find((p) => p.id === id && p.active)
  const { cart, setQty, settings } = useShop()
  const [qty, set] = useState(1),
    [photo, show] = useState(0)
  if (!p) return <Failure title="Product unavailable" />
  const remaining = p.stock - (cart[id] || 0)
  const pictures = p.images
  return (
    <>
      <div className="wrap page">
        <Crumbs items={[['Home', '/'], ['Products', '/shop'], [p.name]]} />
        <div className="split">
          <div>
            <div className="panel overflow-hidden">
              <img
                src={pictures[photo] || pictures[0]}
                alt={p.name}
                className="mx-auto max-h-96 object-contain"
              />
            </div>
            <div className="flex gap-2 mt-3">
              {pictures.map((url, i) => (
                <button
                  className={
                    'overflow-hidden rounded-md p-2 border ' + (photo === i ? 'border-primary' : '')
                  }
                  key={i}
                  aria-label={'Product view ' + (i + 1)}
                  onClick={() => show(i)}
                >
                  <img alt="" className="size-14 object-contain" aria-hidden="true" src={url} />
                </button>
              ))}
            </div>
          </div>
          <div className="stack">
            <div className="between">
              <Link className="more" to={'/shop?category=' + p.category}>
                {p.categoryName}
              </Link>
              <Wish id={id} />
            </div>
            <h1>{p.name}</h1>
            <Price p={p} />
            <p>{p.description}</p>
            <b>{p.stock ? p.stock + ' available · Sold per ' + p.unit : 'Out of stock'}</b>
            <div className="flex flex-wrap gap-3">
              <Quantity qty={qty} min={1} max={remaining} onChange={set} />
              <Button
                disabled={remaining < qty}
                onClick={() => {
                  setQty(id, (cart[id] || 0) + qty)
                  set(1)
                }}
              >
                Add to cart
              </Button>
            </div>
            {cart[id] > 0 && <More to="/cart">{cart[id]} in cart</More>}
            <hr />
            <p>
              <b>Origin</b> · {p.origin}
            </p>
            <p>
              <b>Storage</b> · {p.storage}
            </p>
            <p>
              <b>Delivery</b> · {money(settings.fee)} or free from {money(settings.threshold)}. Pickup
              available.
            </p>
          </div>
        </div>
      </div>
      <Shelf
        title="Related products"
        items={products.filter((x) => x.category === p.category && x.id !== p.id && x.active)}
        to={'/shop?category=' + p.category}
      />
    </>
  )
}
export function Wishlist() {
  const saved = useWishlist(),
    items = useCatalog().filter((p) => p.active && saved.includes(p.id))
  return (
    <div className="wrap page">
      <h1>My wishlist</h1>
      {items.length ? (
        <Grid items={items} />
      ) : (
        <Empty title="Your wishlist is empty">
          <More to="/shop">Find fresh products</More>
        </Empty>
      )}
    </div>
  )
}
