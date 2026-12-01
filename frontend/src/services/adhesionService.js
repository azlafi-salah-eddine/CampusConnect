import api from './api'

export async function getMyAdhesions(params = {}) {
  const { data } = await api.get('/api/adhesions', { params })

  return data
}

export async function getManagedClubs(params = {}) {
  const { data } = await api.get('/api/adhesions/managed-clubs', { params })

  return data
}

export async function getClubRequests(clubId, params = {}) {
  const { data } = await api.get(`/api/clubs/${clubId}/adhesions`, { params })

  return data.data
}

export async function requestJoin(clubId) {
  const { data } = await api.post(`/api/clubs/${clubId}/adhesions`)

  return data.data.adhesion
}

export async function decideAdhesion(adhesionId, statut) {
  const { data } = await api.post(`/api/adhesions/${adhesionId}/decision`, { statut })

  return data.data.adhesion
}

export async function leaveClub(adhesionId) {
  const { data } = await api.post(`/api/adhesions/${adhesionId}/leave`)

  return data.data.adhesion
}
