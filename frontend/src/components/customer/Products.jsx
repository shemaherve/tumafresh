import { Link } from 'react-router-dom'
import {
  faArrowRight,
  faHeart,
  faStar,
  faPlus,
  faMinus,
  faCartPlus,
} from '@fortawesome/free-solid-svg-icons'
import { faHeart as heart } from '@fortawesome/free-regular-svg-icons'
import { Icon, Button, More, Empty } from '@/components/common/Shared'
import { useShop } from '@/stores/shop'
import { money } from '@/utils/format'
export function Wish({ id }) {
  const saved = useShop((s) => s.wishes[s.session || 'guest']?.includes(id) ?? false),
    wish = useShop((s) => s.wish)
  return (
    <button
      aria-pressed={saved}
      className={'wish ' + (saved ? 'text-red-600' : '')}
      aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
      onClick={() => wish(id)}
    >
      <Icon icon={saved ? faHeart : heart} />
    </button>
  )
}
export function Quantity({ qty, max, min = 0, onChange }) {
  return (
    <div className="quantity">
      <button aria-label="Decrease quantity" disabled={qty <= min} onClick={() => onChange(qty - 1)}>
        <Icon icon={faMinus} />
      </button>
      <span>{qty}</span>
      <button aria-label="Increase quantity" disabled={qty >= max} onClick={() => onChange(qty + 1)}>
        <Icon icon={faPlus} />
      </button>
    </div>
  )
}
export function Price({ p }) {
  return (
    <div className="price">
      <strong>{money(p.price)}</strong> / {p.unit}{' '}
      {p.previous > p.price && <del>{money(p.previous)}</del>}
    </div>
  )
}
export function ProductCard({ p }) {
  const setQty = useShop((s) => s.setQty),
    qty = useShop((s) => s.cart[p.id]),
    url = '/product/' + p.id
  return (
    <article className="product">
      <Wish id={p.id} />
      <Link to={url}>
        <img loading="lazy" src={p.images[0]} alt={p.name} />
        <div className="between text-xs text-dim">
          <span>{p.categoryName}</span>
          {p.rating && (
            <span>
              <Icon icon={faStar} className="text-secondary" /> {p.rating}
            </span>
          )}
        </div>
        <h3>{p.name}</h3>
      </Link>
      <Price p={p} />
      <div className="between mt-auto flex-wrap">
        <small className={p.stock ? 'text-primary' : 'text-red-700'}>
          {p.stock ? 'In stock' : 'Out of stock'}
        </small>
        {qty ? (
          <Quantity qty={qty} max={p.stock} onChange={(q) => setQty(p.id, q)} />
        ) : (
          <Button
            size="sm"
            aria-label={'Add ' + p.name + ' to cart'}
            disabled={!p.stock}
            onClick={() => setQty(p.id, 1)}
          >
            <Icon icon={faCartPlus} /> Add
          </Button>
        )}
      </div>
    </article>
  )
}
export function Grid({ items }) {
  return items.length ? (
    <div className="products">
      {items.map((p) => (
        <ProductCard key={p.id} p={p} />
      ))}
    </div>
  ) : (
    <Empty />
  )
}
export function Shelf({ title, items, to, limit = 5 }) {
  return (
    items.length > 0 && (
      <section className={limit === 10 ? 'wrap shelf product-selection' : 'wrap shelf'}>
        <div className="between section-head">
          <h2>{title}</h2>
          {limit === 10 ? (
            <Button asChild variant="outline" size="sm">
              <Link to={to}>
                View all <Icon icon={faArrowRight} />
              </Link>
            </Button>
          ) : (
            <More to={to} />
          )}
        </div>
        <Grid items={items.slice(0, limit)} />
      </section>
    )
  )
}
export function Categories({ all = false }) {
  const categories = useShop((s) => s.categories)
  return (
    <section className="wrap categories">
      <div className="between section-head">
        <h2>Shop by category</h2>
        <More to={all ? '/shop' : '/categories'}>{all ? 'All products' : 'View all'}</More>
      </div>
      <div className="category-grid">
        {(all ? categories : categories.slice(0, 8)).map((c) => (
          <Link key={c.id} to={'/shop?category=' + c.id}>
            <div style={{ backgroundColor: c.color }}>
              <img loading="lazy" src={c.image} alt="" />
            </div>
            {c.name}
          </Link>
        ))}
      </div>
    </section>
  )
}
