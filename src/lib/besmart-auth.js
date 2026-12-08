/**
 * Django-native auth for the vendor dashboard BFF.
 *
 * Replaces Supabase Auth. The vendor's session is the Django simplejwt
 * access/refresh pair, stored in httpOnly cookies. No vendor_sessions table,
 * no Supabase client — every token operation goes to the BeSmart Django API.
 */
import { cookies } from 'next/headers'

export const ACCESS_COOKIE = 'vendor_access'
export const REFRESH_COOKIE = 'vendor_refresh'

export function getBesmartBaseUrl() {
  return (
    process.env.BESMART_API_URL ||
    process.env.NEXT_PUBLIC_BESMART_API_URL ||
    'https://api.xbesmart.com'
  )
}

const COOKIE_BASE = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
}
const ACCESS_MAX_AGE = 7 * 24 * 60 * 60   // 7 days (matches access token)
const REFRESH_MAX_AGE = 60 * 24 * 60 * 60 // 60 days (matches refresh token)

export async function setAuthCookies(access, refresh) {
  const c = await cookies()
  if (access) c.set(ACCESS_COOKIE, access, { ...COOKIE_BASE, maxAge: ACCESS_MAX_AGE })
  if (refresh) c.set(REFRESH_COOKIE, refresh, { ...COOKIE_BASE, maxAge: REFRESH_MAX_AGE })
}

export async function clearAuthCookies() {
  const c = await cookies()
  c.set(ACCESS_COOKIE, '', { ...COOKIE_BASE, maxAge: 0 })
  c.set(REFRESH_COOKIE, '', { ...COOKIE_BASE, maxAge: 0 })
}

export async function getAccessToken() {
  return (await cookies()).get(ACCESS_COOKIE)?.value || null
}

export async function getRefreshToken() {
  return (await cookies()).get(REFRESH_COOKIE)?.value || null
}

/**
 * Exchange the refresh cookie for a fresh access token via Django
 * (/api/auth/jwt/refresh/). Rotates + persists the new cookies. Returns the
 * new access token, or null if the refresh token is missing/expired/invalid.
 */
export async function refreshBesmartTokens() {
  const refresh = await getRefreshToken()
  if (!refresh) return null
  try {
    const res = await fetch(`${getBesmartBaseUrl()}/api/auth/jwt/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh }),
    })
    if (!res.ok) return null
    const data = await res.json()
    const access = data.access || data.access_token
    const newRefresh = data.refresh || data.refresh_token || refresh
    if (!access) return null
    await setAuthCookies(access, newRefresh)
    return access
  } catch {
    return null
  }
}

/** Decode (without verifying) a JWT's exp claim, in ms. */
export function getJwtExpiryMs(token) {
  try {
    const payload = token.split('.')[1]
    const json = JSON.parse(Buffer.from(payload, 'base64').toString('utf8'))
    return typeof json.exp === 'number' ? json.exp * 1000 : null
  } catch {
    return null
  }
}

/**
 * Return a currently-valid access token, refreshing if the cookie is missing
 * or within the skew window of expiring. { accessToken } or { error, status }.
 */
const SKEW_MS = 2 * 60 * 1000
export async function getBesmartAuthToken({ forceRefresh = false } = {}) {
  let access = await getAccessToken()
  const exp = access ? getJwtExpiryMs(access) : null
  const fresh = !forceRefresh && exp != null && exp - Date.now() > SKEW_MS
  if (!fresh) {
    const refreshed = await refreshBesmartTokens()
    if (refreshed) access = refreshed
  }
  if (!access) {
    return { error: 'Authentication required. Please log in again.', status: 401 }
  }
  return { accessToken: access }
}
