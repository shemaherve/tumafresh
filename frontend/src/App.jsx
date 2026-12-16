import { Routes, Route, useLocation } from 'react-router-dom'
import { useEffect, Suspense, lazy, Component } from 'react'
import CustomerLayout from './layouts/CustomerLayout'
import Home from './pages/customer/Home'
import { Skeleton, Failure } from './components/common/Shared'
import { Categories } from './components/customer/Products'
import Shop, { Wishlist, Details } from './pages/customer/Shop'
import { useShop } from './stores/shop'
const Admin = lazy(() => import('./layouts/AdminLayout'))
const Auth = lazy(() => import('./layouts/AuthLayout'))
const authModes = { '/login': 'login', '/register': 'register', '/forgot-password': 'forgot' }
const Account = lazy(() => import('./pages/customer/Account'))
const Cart = lazy(() => import('./pages/customer/Cart').then((m) => ({ default: m.Cart })))
const Checkout = lazy(() => import('./pages/customer/Cart').then((m) => ({ default: m.Checkout })))
const Payment = lazy(() => import('./pages/customer/Payment'))
const Tracking = lazy(() => import('./pages/customer/Tracking'))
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
  useEffect(() => {
    const shop = useShop.getState()
    shop.hydrateAuth()
    shop.hydrateCatalog()
  }, [])
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0)
  }, [pathname, hash])
  return (
    <Boundary>
      <Suspense fallback={<Skeleton />}>
        <Routes location={background}>
          <Route element={<CustomerLayout />}>
            <Route index element={<Home />} />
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
      </Suspense>
      {authMode && (
        <Suspense fallback={null}>
          <Auth mode={authMode} />
        </Suspense>
      )}
    </Boundary>
  )
}
