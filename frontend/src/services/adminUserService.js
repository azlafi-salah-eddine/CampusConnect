import api from './api'

export async function listUsers(params = {}) {
  const { data } = await api.get('/api/admin/users', { params })

  return data.data
}

export async function getUser(id) {
  const { data } = await api.get(`/api/admin/users/${id}`)

  return data.data.user
}

export async function updateUser(id, payload) {
  const { data } = await api.patch(`/api/admin/users/${id}`, payload)

  return data
}

export async function activateUser(id) {
  const { data } = await api.post(`/api/admin/users/${id}/activate`)

  return data
}

export async function deactivateUser(id) {
  const { data } = await api.post(`/api/admin/users/${id}/deactivate`)

  return data
}

export async function createOrganizer(payload) {
  const { data } = await api.post('/api/admin/users/organisateurs', payload)

  return data
}

export async function resendOrganizerActivation(id) {
  const { data } = await api.post(`/api/admin/users/${id}/activation-email`)

  return data
}
