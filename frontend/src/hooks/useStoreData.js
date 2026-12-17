import { useEffect } from 'react'
import { useShop } from '@/stores/shop'

export function useStoreData({ pathname, search }) {
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/')
  const authReady = useShop((s) => s.authReady)
  const authError = useShop((s) => s.authError)
  const user = useShop((s) => s.authUser)
  const admin = isAdmin && user?.isAdmin
  const adminId = admin ? user.id : null
  const catalog = isAdmin ? (admin ? 'admin' : '') : 'public'
  const ref =
    pathname.match(/^\/(?:track|confirmation|checkout\/payment)\/([^/]+)/)?.[1] ||
    (pathname === '/checkout/payment' && new URLSearchParams(search).get('orderId'))
  const account = pathname.startsWith('/account')
  const history = /^\/account\/(orders|transactions)(\/|$)/.test(pathname)
  const orders = admin
    ? 'admin'
    : ref
      ? 'ref:' + ref
      : history && user?.role === 'CUSTOMER'
        ? 'account'
        : ''
  const catalogReady = useShop((s) => s.catalogReady && s.catalogScope === catalog)
  const ordersReady = useShop((s) => s.ordersReady && s.orderScope === orders)
  const catalogError = useShop((s) => (s.catalogScope === catalog ? s.catalogError : ''))
  const orderError = useShop((s) => (s.orderScope === orders ? s.orderError : ''))
  const { hydrateAuth, hydrateCatalog, hydrateOrders } = useShop.getState()
  useEffect(() => {
    hydrateAuth()
  }, [hydrateAuth])
  useEffect(() => {
    if (!catalog) return
    let lastRefresh = Date.now()
    hydrateCatalog(catalog)
    const refresh = () => {
      if (Date.now() - lastRefresh < 5000) return
      lastRefresh = Date.now()
      hydrateCatalog(catalog)
    }
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [catalog, adminId, hydrateCatalog])
  useEffect(() => {
    hydrateOrders(orders)
    if (!orders) return
    const refresh = () => {
      if (!document.hidden) hydrateOrders(orders)
    }
    const timer = setInterval(refresh, orders === 'admin' ? 30000 : 15000)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [orders, user?.id, hydrateOrders])
  const needAuth = isAdmin || account || pathname.startsWith('/checkout')
  const error = (needAuth && authError) || catalogError || orderError
  const loading =
    (needAuth && !authReady) ||
    (catalog && !catalogReady && pathname !== '/') ||
    (orders && !ordersReady)
  return {
    loading,
    error,
    retry: () => {
      if (authError) hydrateAuth()
      if (catalogError) hydrateCatalog(catalog)
      if (orderError) hydrateOrders(orders)
    },
  }
}
