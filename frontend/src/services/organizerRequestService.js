import api from './api'

export async function listOrganizerRequests(params = {}) {
  const { data } = await api.get('/api/admin/organizer-requests', { params })

  return data.data
}

export async function getOrganizerRequest(id) {
  const { data } = await api.get(`/api/admin/organizer-requests/${id}`)

  return data.data.request
}

export async function approveOrganizerRequest(id) {
  const { data } = await api.post(`/api/admin/organizer-requests/${id}/approve`)

  return data
}

export async function rejectOrganizerRequest(id, reason = '') {
  const { data } = await api.post(`/api/admin/organizer-requests/${id}/reject`, { reason: reason || null })

  return data
}
