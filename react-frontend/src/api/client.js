import axios from 'axios'

const STORAGE_KEY = 'et_token'

const client = axios.create({
  baseURL: '/api',
  timeout: 10000,
})

client.interceptors.request.use((config) => {
  const token = localStorage.getItem(STORAGE_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

let onUnauthorised = null

client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      if (typeof onUnauthorised === 'function') {
        onUnauthorised()
      }
    }
    return Promise.reject(error)
  },
)

export function setUnauthorisedHandler(fn) {
  onUnauthorised = fn
}

export function storeToken(token) {
  if (token) {
    localStorage.setItem(STORAGE_KEY, token)
  } else {
    localStorage.removeItem(STORAGE_KEY)
  }
}

export function readToken() {
  return localStorage.getItem(STORAGE_KEY)
}

export function extractError(err, fallback = 'Something went wrong') {
  if (err && err.response && err.response.data && err.response.data.error) {
    return err.response.data.error
  }
  if (err && err.message) {
    return err.message
  }
  return fallback
}

export default client
