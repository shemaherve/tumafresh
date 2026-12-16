import { customers, users, roles } from '../data/people.js'
export function peopleSeed() {
  return { customers, users, roles, session: null, subscribers: [] }
}
export function findDemoUser(state, username) {
  const identifier = username.trim().toLowerCase()
  return [...state.users, ...state.customers].find((u) => {
    const name = u.username || u.email.split('@')[0]
    return name.toLowerCase() === identifier || u.email.toLowerCase() === identifier
  })
}

export function login(state, username, password) {
  const user = findDemoUser(state, username)
  if (!user || password !== 'Fresh123')
    throw Error('Use a demo username and the password Fresh123.')
  return user
}
