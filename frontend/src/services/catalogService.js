import { api } from './api.js'

export async function fetchCatalogApi(admin = false, includeMovements = false) {
  const { data } = await api.get(admin ? '/admin/catalog' : '/catalog', {
    params: admin && !includeMovements ? { movements: false } : undefined,
  })
  return data
}

export async function createProductApi(payload) {
  const { data } = await api.post('/products', payload)
  return data
}

export async function updateProductApi(id, payload) {
  const { data } = await api.patch('/products/' + encodeURIComponent(id), payload)
  return data
}

export async function deleteProductApi(id) {
  const { data } = await api.delete('/products/' + encodeURIComponent(id))
  return data
}

export async function changeProductsApi(ids, action) {
  const { data } = await api.post('/products/bulk', { ids, action })
  return data
}

export async function createCategoryApi(payload) {
  const { data } = await api.post('/categories', payload)
  return data
}

export async function updateCategoryApi(id, payload) {
  const { data } = await api.patch('/categories/' + encodeURIComponent(id), payload)
  return data
}

export async function deleteCategoryApi(id) {
  const { data } = await api.delete('/categories/' + encodeURIComponent(id))
  return data
}

export async function createSupplierApi(payload) {
  const { data } = await api.post('/suppliers', payload)
  return data
}

export async function updateSupplierApi(id, payload) {
  const { data } = await api.patch('/suppliers/' + encodeURIComponent(id), payload)
  return data
}

export async function deleteSupplierApi(id) {
  const { data } = await api.delete('/suppliers/' + encodeURIComponent(id))
  return data
}
