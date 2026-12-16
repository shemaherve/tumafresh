import { customers, users, roles } from '../data/people.js'
import { api } from './api.js'

export function peopleSeed() {
  return { customers, users, roles, session: null, subscribers: [] }
}

export async function signUpApi(formData) {
  const { data } = await api.post('/auth/signup', formData)
  return data
}

export async function signInApi(credentials) {
  const { data } = await api.post('/auth/signin', credentials)
  return data
}

export async function fetchMeApi() {
  const { data } = await api.get('/auth/me')
  return data
}

export async function signOutApi() {
  await api.post('/auth/signout')
}

export async function updateProfileApi(payload) {
  const { data } = await api.patch('/auth/profile', payload)
  return data
}

export async function changePasswordApi(payload) {
  const { data } = await api.patch('/auth/password', payload)
  return data
}

export async function listUsersApi() {
  const { data } = await api.get('/users')
  return data
}

export async function createUserApi(payload) {
  const { data } = await api.post('/users', payload)
  return data
}

export async function updateUserApi(id, payload) {
  const { data } = await api.patch('/users/' + encodeURIComponent(id), payload)
  return data
}

export async function deleteUserApi(id) {
  const { data } = await api.delete('/users/' + encodeURIComponent(id))
  return data
}

