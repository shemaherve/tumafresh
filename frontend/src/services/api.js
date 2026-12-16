import axios from 'axios'
// Reserved for the REST adapter. Phase 1 never sends an API request.
export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', timeout: 15000 })
