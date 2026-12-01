import api from './api'

export async function getProfile() {
  const { data } = await api.get('/api/profile')

  return data.data.user
}

export async function updateProfile(formData) {
  const { data } = await api.post('/api/profile', formData)

  return data.data.verification_required ? { ...data.data, message: data.message } : data.data.user
}
