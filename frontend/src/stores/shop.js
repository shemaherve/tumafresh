import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { catalogSeed, withStock } from '@/services/productService'
import { orderSeed } from '@/data/orders'
import { place, transition, submitPayment, approveOrder, assignMoto, confirmDelivery } from '@/services/orderService'
import { peopleSeed, fetchMeApi, signOutApi } from '@/services/authService'
import { fetchCatalogApi } from '@/services/catalogService'
import { AUTH_TOKEN_KEY } from '@/services/api'
import { toast } from 'sonner'
import { useMemo } from 'react'
const key = 'tumafresh-demo-v1'
export const useShop = create(
  persist(
    (set, get) => ({
      ...orderSeed(catalogSeed()),
      ...peopleSeed(),
      authUser: null,
      authReady: false,
      catalogReady: false,
      cart: {},
      coupon: '',
      location: 'Kigali',
      wishes: {},
      patch: set,
      setAuth: (user, token) => {
        if (typeof localStorage !== 'undefined') {
          if (token) localStorage.setItem(AUTH_TOKEN_KEY, token)
          else if (!user) localStorage.removeItem(AUTH_TOKEN_KEY)
        }
        set((s) => {
          if (!user) return { authUser: null, session: null, authReady: true }
          const guestWishes = s.wishes.guest || []
          const userWishes = [...new Set([...(s.wishes[user.id] || []), ...guestWishes])]
          const customers =
            user.role === 'CUSTOMER'
              ? s.customers.some((c) => c.id === user.id)
                ? s.customers.map((c) => (c.id === user.id ? user : c))
                : [user, ...s.customers]
              : s.customers
          return {
            authUser: user,
            session: user.id,
            authReady: true,
            customers,
            wishes: { ...s.wishes, [user.id]: userWishes, guest: [] },
          }
        })
      },
      clearAuth: async () => {
        try {
          await signOutApi()
        } catch {
          // Clear client session even if network signout fails.
        }
        if (typeof localStorage !== 'undefined') localStorage.removeItem(AUTH_TOKEN_KEY)
        set({ authUser: null, session: null, authReady: true })
      },
      hydrateAuth: async () => {
        try {
          const { user } = await fetchMeApi()
          get().setAuth(user)
        } catch {
          if (typeof localStorage !== 'undefined') localStorage.removeItem(AUTH_TOKEN_KEY)
          set({ authUser: null, session: null, authReady: true })
        }
      },
      hydrateCatalog: async () => {
        try {
          const data = await fetchCatalogApi()
          set({
            categories: data.categories,
            suppliers: data.suppliers,
            products: data.products,
            batches: data.batches,
            movements: data.movements,
            catalogReady: true,
          })
        } catch {
          set({ catalogReady: true })
        }
      },
      save: (collection, item) =>
        set((s) => ({
          [collection]: s[collection].some((x) => x.id === item.id)
            ? s[collection].map((x) => (x.id === item.id ? item : x))
            : [item, ...s[collection]],
          ...(collection === 'customers' && s.authUser?.id === item.id ? { authUser: item } : {}),
        })),
      setQty: (id, qty) => {
        const product = withStock(get()).find((p) => p.id === id)
        const cart = { ...get().cart },
          previous = cart[id] || 0
        const unavailable = !product?.active || qty > product.stock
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
      placeOrder: (data) => {
        const update = place(get(), data)
        set(update)
        return update.orders[0].id
      },
      submitPayment: (id, data) => set(submitPayment(get(), id, data)),
      approveOrder: (id) => set(approveOrder(get(), id)),
      assignMoto: (id, motoNumber) => set(assignMoto(get(), id, motoNumber)),
      confirmDelivery: (id, delivered) => set(confirmDelivery(get(), id, delivered)),
      progress: (id, status) => set(transition(get(), id, status)),
    }),
    {
      name: key,
      partialize: (state) => {
        const persisted = { ...state }
        delete persisted.authReady
        delete persisted.catalogReady
        return persisted
      },
    },
  ),
)
window.addEventListener('storage', (event) => {
  if (event.key === key && event.newValue) useShop.persist.rehydrate()
})
export function useCatalog() {
  const { products, batches, categories } = useShop()
  return useMemo(() => withStock({ products, batches, categories }), [products, batches, categories])
}
export function useCustomer() {
  const { authUser, customers, session } = useShop()
  if (authUser) return authUser.role === 'CUSTOMER' ? authUser : null
  return customers.find((c) => c.id === session) || null
}
export function useAdminUser() {
  const { authUser, users, session } = useShop()
  if (authUser) {
    if (authUser.role !== 'ADMIN' && authUser.role !== 'CLERK') return null
    return {
      ...authUser,
      role: authUser.adminRoleId || (authUser.role === 'ADMIN' ? 'manager' : 'clerk'),
    }
  }
  return users.find((u) => u.id === session) || null
}
export function useWishlist() {
  const { wishes, session } = useShop()
  return wishes[session || 'guest'] || []
}
