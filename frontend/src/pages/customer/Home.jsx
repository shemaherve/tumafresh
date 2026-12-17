import { Link } from 'react-router-dom'
import {
  faArrowRight,
  faLeaf,
  faTruckFast,
  faSeedling,
  faBasketShopping,
  faStar,
  faBoxOpen,
  faLocationDot,
  faShieldHeart,
} from '@fortawesome/free-solid-svg-icons'
import { useState } from 'react'
import { toast } from 'sonner'
import { useCatalog, useShop } from '@/stores/shop'
import { Icon, Button, Input } from '@/components/common/Shared'
import { Shelf, Categories } from '@/components/customer/Products'
import { testimonials } from '@/data/people'
import { image } from '@/utils/format'
const slides = [
  [
    'Fresh groceries,',
    'delivered',
    'daily',
    'Shop farm-fresh fruits, vegetables, meat, and more from trusted local farmers across Rwanda.',
    'Shop Now',
    '/shop',
    'basket',
    'A basket of fresh vegetables',
  ],
  [
    'Seasonal picks,',
    'full of',
    'flavour',
    'Find sweet mangoes, juicy pineapples, and more of the season’s best fruit from Rwanda.',
    'Shop Seasonal',
    '/shop?sort=seasonal',
    'fruit',
    'Assorted fresh fruits',
  ],
  [
    'Daily staples,',
    'better',
    'prices',
    'Save on fresh ingredients for your kitchen with this week’s special offers.',
    'Shop Offers',
    '/offers',
    'vegetables',
    'Fresh vegetables',
  ],
]
function Hero() {
  const [index, setIndex] = useState(0)
  const [headline, line, word, description, cta, to, picture, alt] = slides[index]
  return (
    <section className="hero" aria-label="Featured collections">
      <svg className="sweep" viewBox="0 0 760 520" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 0H760V475C631 469 575 390 456 360C302 321 66 345 0 0" fill="currentColor" />
      </svg>
      <div className="wrap hero-interior">
        <div className="hero-copy" aria-live="polite">
          <div className="eyebrow">
            <Icon icon={faLeaf} /> Fresh from Rwanda
          </div>
          <h1>
            {headline}
            <br />
            <span>
              {line}{' '}
              <i>
                {word}
                <svg viewBox="0 0 160 16" preserveAspectRatio="none" aria-hidden="true">
                  <path fill="currentColor" d="M1 13Q62 -7 153 6Q163 8 157 12Q86 5 4 16Z" />
                </svg>
              </i>
              .
            </span>
          </h1>
          <p>{description}</p>
          <div className="flex gap-3 sm:gap-4">
            <Button asChild size="lg">
              <Link to={to}>
                {cta} <Icon icon={faArrowRight} />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <a href="#categories">Explore Categories</a>
            </Button>
          </div>
        </div>
        <div className="hero-art">
          <div className="orbit" />
          <img
            className="main-photo"
            src={image(picture === 'basket' ? 'basket-480' : picture)}
            srcSet={
              picture === 'basket' ? '/images/basket-480.webp 1x, /images/basket-860.webp 2x' : undefined
            }
            alt={alt}
            fetchPriority="high"
          />
          {['basil', 'tomato', 'lime', 'chilli', 'leaf'].map((name) => (
            <img
              key={name}
              className={'float ' + name}
              src={image(name)}
              alt=""
              fetchPriority="low"
              decoding="async"
            />
          ))}
        </div>
        <div className="dots">
          {slides.map(([name], i) => (
            <button
              key={name}
              aria-label={'Show ' + name.slice(0, -1)}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
function Features({ title, items }) {
  return (
    <section className="wrap shelf">
      <h2>{title}</h2>
      <div className="info-grid">
        {items.map(([icon, label, copy]) => (
          <article key={label}>
            <Icon icon={icon} />
            <h3>{label}</h3>
            <p>{copy}</p>
          </article>
        ))}
      </div>
    </section>
  )
}
function Newsletter() {
  const subscribers = useShop((s) => s.subscribers)
  const patch = useShop((s) => s.patch)
  return (
    <section className="newsletter">
      <div className="wrap between flex-wrap">
        <div>
          <h2>Fresh offers in your inbox</h2>
          <p>Subscribe for seasonal picks and weekly savings.</p>
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            const email = e.target.email.value.trim().toLowerCase()
            if (subscribers.includes(email)) return toast.info('Already subscribed.')
            patch({ subscribers: [...subscribers, email] })
            toast.success('Subscription saved.')
            e.target.reset()
          }}
        >
          <Input
            type="email"
            name="email"
            required
            aria-label="Email address"
            placeholder="Your email address"
          />
          <Button>Subscribe</Button>
        </form>
      </div>
    </section>
  )
}
export default function Home() {
  const allProducts = useCatalog().filter((p) => p.active)
  const products = allProducts.filter((p) => p.stock)
  const sales = useShop((s) => s.sales)
  const featured = [...allProducts.slice(5, 15), ...allProducts.slice(0, 5)].slice(0, 10)
  return (
    <>
      <Hero />
      <div id="categories">
        <Categories />
      </div>
      <Shelf title="Newest products" items={allProducts} to="/shop?sort=new" />
      <Shelf title="Products" items={featured} to="/shop" limit={10} />
      <Shelf
        title="Popular fresh products"
        items={[...products].sort((a, b) => b.popularity - a.popularity)}
        to="/shop?sort=popular"
      />
      <Shelf title="In season now" items={products.filter((p) => p.seasonal)} to="/shop?sort=seasonal" />
      <section className="wrap promo">
        <div>
          <h2>Save 10% on your basket</h2>
          <p>
            Use code <b>FRESH10</b> in your cart.
          </p>
          <Button asChild>
            <Link to="/offers">
              Special Offers <Icon icon={faArrowRight} />
            </Link>
          </Button>
        </div>
        <img src={image('fruit')} alt="" loading="lazy" decoding="async" />
      </section>
      <Shelf
        title="Best sellers"
        items={products
          .filter((p) => sales[p.id])
          .sort((a, b) => (sales[b.id] || 0) - (sales[a.id] || 0))}
        to="/shop?sort=sales"
      />
      <Features
        title="Why choose TumaFresh?"
        items={[
          [faSeedling, 'Farm fresh', 'Our growers harvest locally for a shorter journey to your table.'],
          [faShieldHeart, 'Quality checked', 'Every batch is checked for freshness before packing.'],
          [
            faTruckFast,
            'Flexible delivery',
            'Choose your preferred time or collect your order in person.',
          ],
        ]}
      />
      <Features
        title="How it works"
        items={[
          [faBasketShopping, '1. Fill your cart', 'Choose your groceries and quantities.'],
          [faLocationDot, '2. Choose a time', 'Tell us where and when you need your order.'],
          [faBoxOpen, '3. Get your groceries', 'Follow your order from packing to your doorstep.'],
        ]}
      />
      <section className="wrap shelf">
        <h2>From our customers</h2>
        <div className="info-grid">
          {testimonials.map(([name, place, quote]) => (
            <article key={name}>
              <span className="text-secondary">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Icon key={i} icon={faStar} />
                ))}
              </span>
              <p className="my-4">“{quote}”</p>
              <b>{name}</b> · {place}
            </article>
          ))}
        </div>
      </section>
      <Newsletter />
    </>
  )
}
