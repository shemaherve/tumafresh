import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { catalogSeed, withStock } from '@/services/productService'
import { orderSeed } from '@/data/orders'
import { place, transition } from '@/services/orderService'
import { peopleSeed } from '@/services/authService'
import { toast } from 'sonner'
import { useMemo } from 'react'
const key = 'tumafresh-demo-v1'
export const useShop = create(
  persist(
    (set, get) => ({
      ...orderSeed(catalogSeed()),
      ...peopleSeed(),
      cart: {},
      coupon: '',
      location: 'Kigali',
      wishes: {},
      patch: set,
      save: (collection, item) =>
        set((s) => ({
          [collection]: s[collection].some((x) => x.id === item.id)
            ? s[collection].map((x) => (x.id === item.id ? item : x))
            : [item, ...s[collection]],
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
      progress: (id, status) => set(transition(get(), id, status)),
    }),
    { name: key },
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
  const { customers, session } = useShop()
  return customers.find((c) => c.id === session)
}
export function useWishlist() {
  const { wishes, session } = useShop()
  return wishes[session || 'guest'] || []
}
