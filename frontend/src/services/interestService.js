import api from './api'

export async function getInterests() {
  const { data } = await api.get('/api/student/interests')

  return data.data
}

export async function saveInterests(interests) {
  const { data } = await api.put('/api/student/interests', { interests })

  return { ...data.data, message: data.message }
}

export async function skipInterests() {
  const { data } = await api.post('/api/student/interests/skip')

  return { ...data.data, message: data.message }
}
