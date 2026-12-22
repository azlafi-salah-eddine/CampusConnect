import api, { ensureCsrf } from './api'

let currentUserPromise = null

export async function login(credentials) {
  await ensureCsrf()
  const { data } = await api.post('/api/auth/login', credentials)

  return data.data.user
}

export async function register(payload) {
  await ensureCsrf()
  const { data } = await api.post('/api/auth/register', payload)

  return { ...data.data, message: data.message }
}

export async function registerOrganizer(payload) {
  await ensureCsrf()
  const { data } = await api.post('/api/auth/register-organizer', payload)

  return { ...data.data, message: data.message }
}

export async function verifyEmail(email, code) {
  const { data } = await api.post('/api/auth/verify-email', { email, code })
  return data
}

export async function resendOtp(email) {
  const { data } = await api.post('/api/auth/resend-otp', { email })
  return data
}

export async function forgotPassword(email) {
  const { data } = await api.post('/api/auth/forgot-password', { email })
  return data
}

export async function verifyResetOtp(email, code) {
  const { data } = await api.post('/api/auth/verify-reset-otp', { email, code })
  return data
}

export async function resetPassword(payload) {
  const { data } = await api.post('/api/auth/reset-password', payload)
  return data
}

export async function checkOrganizerActivation(email, token) {
  const { data } = await api.post('/api/auth/organizer-activation/check', { email, token })
  return data.data.user
}

export async function activateOrganizer(payload) {
  const { data } = await api.post('/api/auth/activate-organizer', payload)
  return data
}

export function me() {
  if (!currentUserPromise) {
    // Share bootstrap requests and establish the session before reading the user.
    currentUserPromise = ensureCsrf()
      .then(() => api.get('/api/auth/me'))
      .then(({ data }) => data.data.user)
      .finally(() => { currentUserPromise = null })
  }

  return currentUserPromise
}

export async function logout() {
  const { data } = await api.post('/api/auth/logout')

  return data
}
