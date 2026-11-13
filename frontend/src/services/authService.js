import api, { ensureCsrf } from './api'

export async function login(credentials) {
  await ensureCsrf()
  const { data } = await api.post('/api/auth/login', credentials)

  return data.data.user
}

export async function register(payload) {
  await ensureCsrf()
  const { data } = await api.post('/api/auth/register', payload)

  return data.data.user
}

export async function me() {
  const { data } = await api.get('/api/auth/me')

  return data.data.user
}

export async function logout() {
  const { data } = await api.post('/api/auth/logout')

  return data
}
