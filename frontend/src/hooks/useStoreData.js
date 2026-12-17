import { useEffect } from 'react'
import { useShop } from '@/stores/shop'

// Refresh on focus and while visible without stacking requests on a slow connection.
function watchData(load, interval) {
  let pending = false
  let lastStart = 0
  async function refresh() {
    if (pending || (lastStart && (document.hidden || Date.now() - lastStart < 5000))) return
    pending = true
    lastStart = Date.now()
    try {
      await load()
    } finally {
      pending = false
    }
  }
  refresh()
  const timer = interval ? setInterval(refresh, interval) : undefined
  window.addEventListener('focus', refresh)
  return () => {
    clearInterval(timer)
    window.removeEventListener('focus', refresh)
  }
}

export function useStoreData({ pathname, search }) {
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/')
  const authReady = useShop((s) => s.authReady)
  const authError = useShop((s) => s.authError)
  const user = useShop((s) => s.authUser)
  const admin = isAdmin && user?.isAdmin
  const adminId = admin ? user.id : null
  const searching = useShop((s) => admin && s.adminSearch)
  const section = pathname.split('/')[2] || ''
  const includeMovements = admin && ['inventory', 'stock-in', 'stock-out'].includes(section)
  const needsOrders =
    admin && ['', 'orders', 'delivery', 'payments', 'transactions', 'reports'].includes(section)
  const needsCatalog =
    admin &&
    ![
      'orders',
      'delivery',
      'payments',
      'transactions',
      'customers',
      'users',
      'roles',
      'profile',
    ].includes(section)
  const catalog = isAdmin ? (needsCatalog || searching ? 'admin' : '') : 'public'
  const leavingAdmin = useShop((s) => !isAdmin && s.catalogScope === 'admin')
  const ref =
    pathname.match(/^\/(?:track|confirmation|checkout\/payment)\/([^/]+)/)?.[1] ||
    (pathname === '/checkout/payment' && new URLSearchParams(search).get('orderId'))
  const account = pathname.startsWith('/account')
  const history = /^\/account\/(orders|transactions)(\/|$)/.test(pathname)
  const orders = admin
    ? needsOrders || searching
      ? 'admin'
      : 'alerts'
    : ref
      ? 'ref:' + ref
      : history && user?.role === 'CUSTOMER'
        ? 'account'
        : ''
  const catalogReady = useShop(
    (s) => s.catalogReady && s.catalogScope === catalog && (!includeMovements || s.hasMovements),
  )
  const ordersReady = useShop((s) => s.ordersReady && s.orderScope === orders)
  const catalogError = useShop((s) => (s.catalogScope === catalog ? s.catalogError : ''))
  const orderError = useShop((s) => (s.orderScope === orders ? s.orderError : ''))
  const { hydrateAuth, hydrateCatalog, hydrateOrders } = useShop.getState()
  useEffect(() => {
    hydrateAuth()
  }, [hydrateAuth])
  useEffect(() => {
    if (!catalog) return
    return watchData(() => hydrateCatalog(catalog, includeMovements))
  }, [catalog, adminId, hydrateCatalog, includeMovements])
  useEffect(() => {
    if (!orders) {
      hydrateOrders('')
      return
    }
    return watchData(() => hydrateOrders(orders), admin ? 30000 : 15000)
  }, [orders, user?.id, admin, hydrateOrders])
  const needAuth = isAdmin || account || pathname.startsWith('/checkout')
  const needCatalog = isAdmin
    ? needsCatalog
    : !account && !pathname.startsWith('/track') && !pathname.startsWith('/confirmation/')
  const needOrders = isAdmin ? needsOrders : !!orders
  const error = (needAuth && authError) || (needCatalog && catalogError) || (needOrders && orderError)
  const loading =
    (needAuth && !authReady) ||
    leavingAdmin ||
    (needCatalog && !catalogReady && pathname !== '/') ||
    (needOrders && !ordersReady)
  return {
    loading,
    error,
    retry: () => {
      if (authError) hydrateAuth()
      if (catalogError) hydrateCatalog(catalog, includeMovements)
      if (orderError) hydrateOrders(orders)
    },
  }
}
