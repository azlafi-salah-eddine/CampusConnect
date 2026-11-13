import api from './api'

export async function getStudentDashboard() {
  const { data } = await api.get('/api/dashboard/student')

  return data.data
}

export async function getOrganizerDashboard() {
  const { data } = await api.get('/api/dashboard/organizer')

  return data.data
}

export async function getAdminDashboard() {
  const { data } = await api.get('/api/dashboard/admin')

  return data.data
}
