import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { available, withStock } from '@/services/productService'
import { defaults, totals, cartItems } from '@/services/orderService'
import { fetchMeApi, signOutApi } from '@/services/authService'
import { fetchCatalogApi } from '@/services/catalogService'
import { api, AUTH_TOKEN_KEY } from '@/services/api'
import { toast } from 'sonner'
import { useMemo } from 'react'

const key = 'tumafresh-shopping-v2'
const emptyOrders = { orders: [], transactions: [], customers: [], notifications: [] }
const emptyCatalog = {
  hasMovements: false,
  products: [],
  categories: [],
  suppliers: [],
  batches: [],
  movements: [],
  sales: {},
  settings: defaults,
}
let authRequest = 0
let catalogRequest = 0
let orderRequest = 0
function replace(rows, item) {
  return rows.some((row) => row.id === item.id)
    ? rows.map((row) => (row.id === item.id ? item : row))
    : [item, ...rows]
}
function noticeList(orders, transactions) {
  const pending = new Set(
    transactions.filter((t) => t.status === 'Pending' && t.submittedAt).map((t) => t.order),
  )
  return orders
    .filter((o) => o.status === 'Not delivered' || (o.status === 'Pending' && pending.has(o.id)))
    .map((o) => ({
      id: o.id,
      message:
        (o.status === 'Not delivered' ? 'Delivery issue reported by ' : 'Payment submitted by ') +
        o.name,
    }))
}

export const useShop = create(
  persist(
    (set, get) => {
      function record({ order, transaction }) {
        orderRequest++
        set((state) => {
          const orders = replace(state.orders, order)
          const transactions = replace(state.transactions, transaction)
          return {
            orders,
            transactions,
            notifications: state.orderScope === 'admin' ? noticeList(orders, transactions) : [],
          }
        })
      }
      async function manage(id, data) {
        const response = await api.patch('/admin/orders/' + encodeURIComponent(id), data)
        record(response.data)
        const stockChanged =
          data.action === 'approve' || data.status === 'Cancelled' || data.status === 'Successful'
        if (stockChanged && get().catalogScope === 'admin') get().hydrateCatalog('admin')
      }
      return {
        ...emptyCatalog,
        ...emptyOrders,
        authUser: null,
        adminSearch: false,
        session: null,
        authReady: false,
        catalogScope: '',
        catalogReady: false,
        catalogError: '',
        orderScope: '',
        ordersReady: false,
        orderError: '',
        cart: {},
        coupon: '',
        location: 'Kigali',
        wishes: {},
        subscribers: [],
        patch: set,
        setAuth: (user, token) => {
          authRequest++
          if (token) localStorage.setItem(AUTH_TOKEN_KEY, token)
          else if (!user) localStorage.removeItem(AUTH_TOKEN_KEY)
          const state = get()
          const switched = state.session !== (user?.id ?? null)
          if (switched) orderRequest++
          if (switched && state.catalogScope === 'admin') catalogRequest++
          const wishes = user
            ? {
                ...state.wishes,
                [user.id]: [
                  ...new Set([...(state.wishes[user.id] || []), ...(state.wishes.guest || [])]),
                ],
                guest: [],
              }
            : state.wishes
          set({
            authUser: user,
            session: user?.id ?? null,
            authReady: true,
            authError: '',
            wishes,
            ...(switched ? { ...emptyOrders, orderScope: '', ordersReady: false } : {}),
            ...(switched && state.catalogScope === 'admin'
              ? { ...emptyCatalog, catalogReady: false, catalogScope: '' }
              : {}),
          })
        },
        clearAuth: async () => {
          try {
            await signOutApi()
          } catch {
            toast.error('Could not close the server session. Please retry.')
            return
          }
          get().setAuth(null)
        },
        hydrateAuth: async () => {
          const request = ++authRequest
          try {
            const { user } = await fetchMeApi()
            if (request === authRequest) get().setAuth(user)
          } catch (error) {
            if (request !== authRequest) return
            if (error.response?.status === 401) get().setAuth(null)
            else set({ authReady: true, authError: error.message })
          }
        },
        hydrateCatalog: async (
          scope = get().catalogScope || 'public',
          includeMovements = get().hasMovements,
        ) => {
          const request = ++catalogRequest
          if (scope !== get().catalogScope)
            set({ ...emptyCatalog, catalogReady: false, catalogScope: scope, catalogError: '' })
          try {
            const data = await fetchCatalogApi(scope === 'admin', includeMovements)
            if (request !== catalogRequest) return
            set({
              ...data,
              hasMovements: scope === 'admin' && includeMovements,
              catalogReady: true,
              catalogError: '',
            })
          } catch (e) {
            if (request === catalogRequest) set({ catalogError: e.message || 'Catalog unavailable.' })
          }
        },
        hydrateOrders: async (scope) => {
          const request = ++orderRequest
          if (scope !== get().orderScope)
            set({ ...emptyOrders, orderScope: scope, ordersReady: false, orderError: '' })
          if (!scope) return
          try {
            if (scope === 'alerts') {
              const { data } = await api.get('/admin/notifications')
              if (request === orderRequest)
                set({ notifications: data.notifications, ordersReady: true, orderError: '' })
              return
            }
            const single = scope.startsWith('ref:')
            const url = single
              ? '/orders/' + encodeURIComponent(scope.slice(4))
              : scope === 'admin'
                ? '/admin/orders'
                : '/orders'
            const { data } = await api.get(url)
            if (request !== orderRequest) return
            const rows = single
              ? { orders: [data.order], transactions: data.transaction ? [data.transaction] : [] }
              : data
            set({
              ...rows,
              notifications: scope === 'admin' ? noticeList(rows.orders, rows.transactions) : [],
              ordersReady: true,
              orderError: '',
            })
          } catch (error) {
            if (request !== orderRequest) return
            if (scope.startsWith('ref:') && error.response?.status === 404)
              set({ ...emptyOrders, ordersReady: true, orderError: '' })
            else set({ orderError: error.message || 'Orders unavailable.' })
          }
        },
        setQty: (id, qty) => {
          const { products, batches } = get()
          const product = products.find((p) => p.id === id)
          const cart = { ...get().cart },
            previous = cart[id] || 0
          const unavailable = !product?.active || qty > (product.stock ?? available(batches, id))
          if (!Number.isInteger(qty) || qty < 0 || (unavailable && qty > previous))
            return toast.error('That quantity is unavailable.')
          if (qty) cart[id] = qty
          else delete cart[id]
          set({ cart, ...(!Object.keys(cart).length ? { coupon: '' } : {}) })
          if (qty > 0 && qty > previous) toast.success(product.name + ' added to cart')
        },
        wish: (id) =>
          set((s) => {
            const key = s.session || 'guest',
              list = s.wishes[key] || []
            return {
              wishes: {
                ...s.wishes,
                [key]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
              },
            }
          }),
        placeOrder: async (data) => {
          const state = get()
          const items = cartItems(state)
          const { total } = totals(items, state.settings, state.coupon, data.delivery === 'Pickup')
          const cart = items.map(({ id, qty }) => ({ id, qty }))
          try {
            const response = await api.post('/orders', { ...data, cart, coupon: state.coupon, total })
            record(response.data)
            set({ cart: {}, coupon: '' })
            return response.data.order.id
          } catch (error) {
            if (error.response?.status === 409) await get().hydrateCatalog()
            throw error
          }
        },
        submitPayment: async (id, data) =>
          record((await api.post('/orders/' + encodeURIComponent(id) + '/payment', data)).data),
        approveOrder: (id) => manage(id, { action: 'approve' }),
        assignMoto: (id, motoNumber, riderPhone) =>
          manage(id, { action: 'dispatch', motoNumber, riderPhone }),
        confirmDelivery: async (id, delivered) =>
          record(
            (await api.post('/orders/' + encodeURIComponent(id) + '/delivery', { delivered })).data,
          ),
        progress: (id, status) => manage(id, { action: 'progress', status }),
        setPayment: (id, status) => manage(id, { action: 'payment', status }),
      }
    },
    {
      name: key,
      partialize: ({ cart, coupon, location, wishes, subscribers }) => ({
        cart,
        coupon,
        location,
        wishes,
        subscribers,
      }),
    },
  ),
)
window.addEventListener('storage', (event) => {
  if (event.key === key && event.newValue) useShop.persist.rehydrate()
  if (event.key === AUTH_TOKEN_KEY) useShop.getState().hydrateAuth()
})

export function useCatalog() {
  const products = useShop((s) => s.products)
  const batches = useShop((s) => s.batches)
  const categories = useShop((s) => s.categories)
  return useMemo(() => withStock({ products, batches, categories }), [products, batches, categories])
}
export function useCustomer() {
  return useShop((s) => (s.authUser?.role === 'CUSTOMER' ? s.authUser : null))
}
export function useAdminUser() {
  const user = useShop((s) => s.authUser)
  if (!user?.isAdmin) return null
  return { ...user, role: user.role === 'ADMIN' ? 'manager' : 'clerk' }
}
export function useWishlist() {
  return useShop((s) => s.wishes[s.session || 'guest']) || []
}
