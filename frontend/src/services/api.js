import axios from 'axios'

export const AUTH_TOKEN_KEY = 'tumafresh-auth-token'

const defaultApiUrl = import.meta.env.DEV ? '/api' : 'https://tmfbackend.vercel.app/api'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || defaultApiUrl,
  timeout: 35000,
  withCredentials: true,
})

// Receipt files use the same API origin and session cookie as their order.
api.interceptors.response.use((response) => {
  const data = response.data
  const resolve = (row) => {
    if (row?.receiptImage) row.receiptImage = api.getUri({ url: row.receiptImage })
  }
  resolve(data?.order)
  resolve(data?.transaction)
  data?.orders?.forEach(resolve)
  data?.transactions?.forEach(resolve)
  return response
})

api.interceptors.request.use((config) => {
  const token = typeof localStorage !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(undefined, async (error) => {
  const config = error.config
  const temporary = error.code === 'ERR_NETWORK' || [502, 503, 504].includes(error.response?.status)
  if (config?.method === 'get' && temporary && (config.retryCount || 0) < 2) {
    config.retryCount = (config.retryCount || 0) + 1
    await new Promise((resolve) => setTimeout(resolve, 500 * config.retryCount))
    return api.request(config)
  }
  error.message = error.response?.data?.message || error.message
  throw error
})
