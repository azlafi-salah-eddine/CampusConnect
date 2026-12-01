import axios from 'axios'

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  withXSRFToken: true,
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
})

let csrfPromise = null

export function ensureCsrf() {
  if (!csrfPromise) {
    csrfPromise = axios
      .get(`${API_URL}/sanctum/csrf-cookie`, { withCredentials: true })
      .catch((error) => {
        csrfPromise = null
        throw error
      })
  }

  return csrfPromise
}

api.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase()

  if (['post', 'put', 'patch', 'delete'].includes(method)) {
    await ensureCsrf()
  }

  return config
})

const STATUS_MESSAGES = {
  401: 'Vous devez être connecté pour continuer.',
  403: "Vous n'avez pas les autorisations nécessaires pour cette action.",
  404: 'La ressource demandée est introuvable.',
  409: 'Cette opération entre en conflit avec des données existantes.',
  419: 'Votre session a expiré. Rechargez la page puis reconnectez-vous.',
  422: 'Certaines informations saisies ne sont pas valides.',
  429: 'Trop de tentatives. Patientez quelques instants.',
  500: 'Une erreur interne est survenue. Réessayez plus tard.',
}

function buildError(message, status, errors, cause) {
  const error = new Error(message)
  error.status = status
  error.errors = errors || {}
  error.cause = cause

  return error
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (!error.response) {
      return Promise.reject(
        buildError(
          'Impossible de joindre le serveur EduLink. Vérifiez que l’API Laravel est démarrée.',
          0,
          {},
          error
        )
      )
    }

    const { status, data } = error.response

    if (status === 401 || (status === 403 && data?.code === 'ACCOUNT_DISABLED')) {
      window.dispatchEvent(new Event('auth:unauthorized'))
    }

    if (status === 419) {
      csrfPromise = null
      try {
        await ensureCsrf()
      } catch {
        /* le prochain envoi retentera l'obtention du cookie CSRF */
      }
    }

    const useGenericMessage = status >= 500 || [401, 404, 419, 429].includes(status)
      || (status === 403 && data?.message === 'This action is unauthorized.')
    const message = (useGenericMessage ? STATUS_MESSAGES[status >= 500 ? 500 : status] : data?.message)
      || STATUS_MESSAGES[status] || 'Une erreur est survenue.'

    const normalized = buildError(message, status, data?.errors, error)
    normalized.code = data?.code
    normalized.data = data?.data
    return Promise.reject(normalized)
  }
)

export default api
