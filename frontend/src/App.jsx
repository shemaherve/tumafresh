import { Routes, Route, useLocation } from 'react-router-dom'
import { useEffect, Suspense, lazy, Component } from 'react'
import CustomerLayout from './layouts/CustomerLayout'
import Home from './pages/customer/Home'
import { Skeleton, Failure, Button } from './components/common/Shared'
import { Categories } from './components/customer/Products'
import { useStoreData } from './hooks/useStoreData'
const loadShop = () => import('./pages/customer/Shop')
const loadTracking = () => import('./pages/customer/Tracking')
const pageLoaders = {
  shop: loadShop,
  offers: loadShop,
  product: loadShop,
  wishlist: loadShop,
  supply: () => import('./pages/customer/Suppliers'),
  admin: () => import('./layouts/AdminLayout'),
  account: () => import('./pages/customer/Account'),
  cart: () => import('./pages/customer/Cart'),
  checkout: () => import('./pages/customer/Checkout'),
  payment: () => import('./pages/customer/Payment'),
  track: loadTracking,
  confirmation: loadTracking,
}
const Shop = lazy(loadShop)
const Wishlist = lazy(() => loadShop().then((m) => ({ default: m.Wishlist })))
const Details = lazy(() => loadShop().then((m) => ({ default: m.Details })))
const Suppliers = lazy(pageLoaders.supply)
const Admin = lazy(pageLoaders.admin)
const Auth = lazy(() => import('./layouts/AuthLayout'))
const authModes = { '/login': 'login', '/register': 'register', '/forgot-password': 'forgot' }
const Account = lazy(pageLoaders.account)
const Cart = lazy(() => pageLoaders.cart().then((m) => ({ default: m.Cart })))
const Checkout = lazy(pageLoaders.checkout)
const Payment = lazy(pageLoaders.payment)
const Tracking = lazy(loadTracking)
class Boundary extends Component {
  state = { error: false }
  static getDerivedStateFromError() {
    return { error: true }
  }
  render() {
    return this.state.error ? <Failure title="This page could not load" /> : this.props.children
  }
}
export default function App() {
  const location = useLocation()
  const authMode = authModes[location.pathname.replace(/\/$/, '')]
  const background = authMode ? location.state?.background || { pathname: '/' } : location
  const { pathname, hash } = background
  const { loading, error, retry } = useStoreData(background)
  useEffect(() => {
    // Download this route's code during the data request. React.lazy handles any import error.
    if (!loading) return
    const page = pathname.startsWith('/checkout/payment') ? 'payment' : pathname.split('/')[1]
    if (Object.hasOwn(pageLoaders, page)) pageLoaders[page]().catch(() => {})
  }, [loading, pathname])
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0)
  }, [pathname, hash])
  return (
    <Boundary>
      <Suspense fallback={<Skeleton />}>
        {error ? (
          <div className="wrap page stack">
            <h1>Unable to load the store</h1>
            <p role="alert">{error}</p>
            <Button className="self-start" onClick={retry}>
              Try again
            </Button>
          </div>
        ) : loading ? (
          <Skeleton />
        ) : (
          <Routes location={background}>
            <Route element={<CustomerLayout />}>
              <Route index element={<Home />} />
              <Route path="supply" element={<Suppliers />} />
              <Route path="shop" element={<Shop />} />
              <Route path="offers" element={<Shop offers />} />
              <Route path="categories" element={<Categories all />} />
              <Route path="product/:id" element={<Details key={pathname} />} />
              <Route path="cart" element={<Cart />} />
              <Route path="wishlist" element={<Wishlist />} />
              <Route path="checkout" element={<Checkout />} />
              <Route path="checkout/payment/:ref?" element={<Payment />} />
              <Route path="track/:ref?" element={<Tracking />} />
              <Route path="confirmation/:ref" element={<Tracking confirmation />} />
              <Route path="account/:tab?/:ref?" element={<Account key={pathname} />} />
            </Route>
            <Route path="admin/:module?" element={<Admin />} />
            <Route path="*" element={<Failure />} />
          </Routes>
        )}
      </Suspense>
      {authMode && (
        <Suspense fallback={null}>
          <Auth mode={authMode} />
        </Suspense>
      )}
    </Boundary>
  )
}
