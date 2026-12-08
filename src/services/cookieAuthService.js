/**
 * Client-side auth service. Talks only to the vendor-dashboard BFF routes,
 * which proxy to the BeSmart Django API. Session = httpOnly Django JWT cookies.
 */
class CookieAuthService {
  // Step 1: request an email OTP code
  async requestOtp(email) {
    try {
      const response = await fetch('/api/auth/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return { success: false, error: data.error || 'Could not send the code.', status: response.status }
      }
      return { success: true, message: data.message }
    } catch (error) {
      return { success: false, error: error.message }
    }
  }

  // Step 2: verify the OTP code and establish the session
  async verifyOtp(email, code) {
    try {
      const response = await fetch('/api/auth/vendor-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, code }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        return { success: false, error: data.error || 'Verification failed.', status: response.status }
      }
      return data // { success, user, vendor, requiresApproval/approved/needsApplication }
    } catch (error) {
      return { success: false, error: error.message }
    }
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
