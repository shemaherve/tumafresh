import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  faLocationDot,
  faTruckFast,
  faChevronDown,
  faBars,
  faCartShopping,
  faMagnifyingGlass,
  faRoute,
  faTag,
} from '@fortawesome/free-solid-svg-icons'
import { faHeart } from '@fortawesome/free-regular-svg-icons'
import ProfileMenu from '@/components/customer/ProfileMenu'
import { Icon, Logo, Modal, Field, Button, Select } from '@/components/common/Shared'
import { useShop, useCustomer, useAdminUser, useWishlist } from '@/stores/shop'
import { money } from '@/utils/format'
function Header() {
  const categories = useShop((s) => s.categories)
  const cart = useShop((s) => s.cart)
  const location = useShop((s) => s.location)
  const patch = useShop((s) => s.patch)
  const settings = useShop((s) => s.settings)
  const wishes = useWishlist(),
    customer = useCustomer(),
    admin = useAdminUser()
  const [dialog, setDialog] = useState('')
  const [drop, setDrop] = useState(false)
  const navigate = useNavigate(),
    route = useLocation()
  const count = Object.values(cart).reduce((a, b) => a + b, 0)
  const account = customer ? '/account' : admin ? '/admin' : '/login'
  const close = () => setDialog('')
  const links = (
    <>
      <NavLink to="/">Home</NavLink>
      <NavLink to="/shop">Product</NavLink>
      <NavLink to="/supply">Shop</NavLink>
      <div
        className="relative"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setDrop(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setDrop(false)
        }}
      >
        <button aria-expanded={drop} onClick={() => setDrop(!drop)}>
          Categories <Icon icon={faChevronDown} className="text-[10px] ml-1" />
        </button>
        {drop && (
          <div className="dropdown" onClick={() => setDrop(false)}>
            {categories.map((c) => (
              <Link key={c.id} to={'/shop?category=' + c.id}>
                {c.name}
              </Link>
            ))}
            <Link className="text-primary" to="/categories">
              All categories
            </Link>
          </div>
        )}
      </div>
      <NavLink to="/offers">
        <Icon className="text-secondary mr-1" icon={faTag} /> Special Offers
      </NavLink>
    </>
  )
  return (
    <header className="store-header">
      <div className="announcement">
        <div className="wrap between">
          <span>
            <Icon icon={faTruckFast} /> Free delivery on orders from{' '}
            <strong>{money(settings.threshold)}</strong>
          </span>
          <div className="hidden min-[721px]:flex items-center">
            <button onClick={() => setDialog('Delivery location')}>
              <Icon icon={faLocationDot} /> Deliver to <b>{location}</b>{' '}
              <Icon icon={faChevronDown} className="text-[10px] ml-1" />
            </button>
            <Link to="/track">
              <Icon icon={faRoute} /> Track Order
            </Link>
          </div>
        </div>
      </div>
      <div className="nav-bar wrap">
        <button className="hamburger" aria-label="Open menu" onClick={() => setDialog('Menu')}>
          <Icon icon={faBars} />
        </button>
        <Logo />
        <nav aria-label="Main" className="desktop-nav">
          {links}
        </nav>
        <form
          className="nav-search"
          key={route.search}
          onSubmit={(e) => {
            e.preventDefault()
            navigate('/shop?q=' + encodeURIComponent(e.target.q.value.trim()))
          }}
        >
          <button aria-label="Search">
            <Icon icon={faMagnifyingGlass} />
          </button>
          <input
            defaultValue={new URLSearchParams(route.search).get('q') || ''}
            type="search"
            name="q"
            placeholder="Search products..."
            aria-label="Search products"
          />
        </form>
        <div className="toolbar">
          <ProfileMenu key={route.key} onOpen={() => setDrop(false)} />
          <Link to="/wishlist" aria-label="Wishlist" title="Wishlist">
            <Icon icon={faHeart} />
            {wishes.length > 0 && <sup>{wishes.length}</sup>}
          </Link>
          <Link to="/cart" aria-label={'Cart, ' + count + ' items'} title="Shopping cart">
            <Icon icon={faCartShopping} />
            <sup>{count}</sup>
          </Link>
        </div>
      </div>
      <Modal title={dialog} open={dialog} onClose={close}>
        {dialog === 'Menu' ? (
          <nav
            className="mobile-nav"
            onClick={(e) => {
              if (e.target.closest('a')) close()
            }}
          >
            {links}
            <Link to="/track">Track Order</Link>
            <button onClick={() => setDialog('Delivery location')}>Deliver to {location}</button>
            <Link to={account} state={account === '/login' ? { background: route } : undefined}>
              Account
            </Link>
            <Link to="/wishlist">Wishlist</Link>
          </nav>
        ) : (
          <form
            className="grid gap-5"
            onSubmit={(e) => {
              e.preventDefault()
              patch({ location: e.target.location.value })
              close()
            }}
          >
            <Field label="Select your delivery area">
              <Select
                name="location"
                defaultValue={location}
                options={[
                  'Kigali',
                  'Gasabo',
                  'Kicukiro',
                  'Nyarugenge',
                  'Musanze',
                  'Huye',
                  'Rubavu',
                  'Rwamagana',
                  'Nyagatare',
                  'Kayonza',
                ]}
              />
            </Field>
            <Button>Save location</Button>
          </form>
        )}
      </Modal>
    </header>
  )
}
export default function CustomerLayout() {
  return (
    <>
      <a className="sr-only focus:not-sr-only" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Outlet />
      </main>
      <footer>
        <div className="wrap grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <Logo />
            <p className="mt-4">Fresh food from Rwanda’s farms to your doorstep.</p>
          </div>
          <div>
            <b>Shop</b>
            <Link to="/shop">All products</Link>
            <Link to="/supply">Shop by supplier</Link>
            <Link to="/categories">Categories</Link>
            <Link to="/offers">Special offers</Link>
          </div>
          <div>
            <b>My TumaFresh</b>
            <Link to="/account">My account</Link>
            <Link to="/track">Track order</Link>
            <Link to="/wishlist">Wishlist</Link>
          </div>
          <div>
            <b>Customer care</b>
            <a href="mailto:hello@tumafresh.test">hello@tumafresh.test</a>
            <span>Kigali, Rwanda</span>
            <Link to="/admin">Administration</Link>
          </div>
        </div>
        <div className="wrap mt-10 pt-5 border-t text-xs">
          © {new Date().getFullYear()} TumaFresh Rwanda
        </div>
      </footer>
    </>
  )
}
