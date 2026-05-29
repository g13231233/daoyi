import http from './http'

export interface LoginResult {
  token: string
  userId: string
  uid: number
  hasCharacter: boolean
  characterName?: string
}

export interface RegisterResult {
  token: string
  userId: string
  uid: number
  hasCharacter: boolean
}

export async function login(username: string, password: string) {
  return http.post<LoginResult>('/auth/login', { username, password })
}

export async function register(username: string, password: string, contact?: string) {
  return http.post<RegisterResult>('/auth/register', { username, password, contact })
}

export async function forgotPassword(username: string, contact: string, newPassword: string) {
  return http.post('/auth/forgot-password', { username, contact, newPassword })
}
