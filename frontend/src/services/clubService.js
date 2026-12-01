import api from './api'

function toFormData(payload) {
  if (payload instanceof FormData) return payload

  const formData = new FormData()

  Object.entries(payload || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return

    formData.append(key, value === true ? '1' : value)
  })

  return formData
}

export async function listClubs(params = {}) {
  const { data } = await api.get('/api/clubs', { params })

  return { clubs: data.data, meta: data.meta, stats: data.stats || {} }
}

export async function getClub(id, params = {}) {
  const { data } = await api.get(`/api/clubs/${id}`, { params })

  return data.data
}

export async function createClub(payload) {
  const { data } = await api.post('/api/clubs', toFormData(payload))

  return data.data.club
}

export async function updateClub(id, payload) {
  const { data } = await api.post(`/api/clubs/${id}`, toFormData(payload))

  return data.data.club
}

export async function archiveClub(id) {
  const { data } = await api.post(`/api/clubs/${id}/archive`)

  return data.data.club
}

export async function getDesignation(clubId, params = {}) {
  const { data } = await api.get(`/api/clubs/${clubId}/designation`, { params })

  return data.data
}

export async function designateResponsible(clubId, idEtudiant) {
  const { data } = await api.post(`/api/clubs/${clubId}/designation`, {
    id_etudiant: idEtudiant,
  })

  return data.data.designation
}

export async function terminateDesignation(designationId) {
  const { data } = await api.post(`/api/designations/${designationId}/terminate`)

  return data.data.designation
}
