/**
 * Client-side auth service. Talks only to the vendor-dashboard BFF routes,
 * which proxy to the BeSmart Django API. Session = httpOnly Django JWT cookies.
 */
class CookieAuthService {
  async _post(url, body) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return { success: false, error: data.error || 'Request failed.', status: response.status }
      }
      return { success: true, ...data }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }

  // Email + password sign-in -> { success, user, vendor, requiresApproval/approved/needsApplication }
  async signIn(email, password) {
    return this._post('/api/auth/vendor-login', { email, password })
  }

  // Create account: details + password, then the emailed code (signs in on success)
  async startSignup(fullName, email, password) {
    return this._post('/api/auth/signup', { fullName, email, password })
  }

  async verifySignup(email, code) {
    return this._post('/api/auth/signup/verify', { email, code })
  }

  // Forgot password: emailed code, then a new password
  async requestPasswordReset(email) {
    return this._post('/api/auth/forgot-password', { email })
  }

  async resetPassword(email, code, password) {
    return this._post('/api/auth/reset-password', { email, code, password })
  }

  // Validate session token from cookies (via BFF -> Django)
  async validateSessionFromCookies() {
    try {
      const response = await fetch('/api/auth/validate-session', {
        method: 'GET',
        credentials: 'include',
      })
      if (!response.ok) {
        return { valid: false, vendor: null, user: null }
      }
      const data = await response.json()
      if (data.valid) {
        return { valid: true, vendor: data.vendor, user: data.user, needsApplication: data.needsApplication }
      }
      return { valid: false, vendor: null, user: null }
    } catch (error) {
      console.error('Error validating session from cookies:', error)
      return { valid: false, vendor: null, user: null }
    }
  }

  // Refresh the access token (via BFF -> Django)
  async refreshSession() {
    try {
      const response = await fetch('/api/auth/refresh-session', {
        method: 'POST',
        credentials: 'include',
      })
      if (!response.ok) {
        return { success: false, status: response.status }
      }
      const data = await response.json()
      return { success: !!data.success }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }

  // Log out
  async invalidateSession() {
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
    } catch (error) {
      console.error('Error invalidating session:', error)
    }
  }
}

export const cookieAuthService = new CookieAuthService()
