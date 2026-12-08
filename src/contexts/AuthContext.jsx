'use client'
import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { cookieAuthService } from '@/services/cookieAuthService'
import toast from 'react-hot-toast'

const AuthContext = createContext()

const PUBLIC_PREFIXES = [
  '/privacy',
  '/terms',
]

function isPublicPath(pathname) {
  return Boolean(pathname && PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix)))
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [vendor, setVendor] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isClient, setIsClient] = useState(false)
  const [sessionToken, setSessionToken] = useState(null)
  const router = useRouter()
  const pathname = usePathname()
  const refreshIntervalRef = useRef(null)
  const authInitializedRef = useRef(false)
  const refreshInFlightRef = useRef(null)

  const stopSessionRefreshTimer = useCallback(() => {
    if (refreshIntervalRef.current) {
      clearInterval(refreshIntervalRef.current)
      refreshIntervalRef.current = null
    }
  }, [])

  const clearAuthState = useCallback(() => {
    stopSessionRefreshTimer()
    authInitializedRef.current = false
    setUser(null)
    setVendor(null)
    setSessionToken(null)
    setError(null)
  }, [stopSessionRefreshTimer])

  const signOut = useCallback(async () => {
    try {
      await cookieAuthService.invalidateSession()
      clearAuthState()
      router.push('/')
    } catch (err) {
      console.error('Sign out error:', err)
      clearAuthState()
      router.push('/')
    }
  }, [clearAuthState, router])

  // Force logout + login redirect when an API returns invalid/expired session
  const handleSessionExpired = useCallback(async (message) => {
    toast.error(message || 'Your session has expired. Please log in again.')
    await signOut()
  }, [signOut])

  const refreshSession = useCallback(async () => {
    if (refreshInFlightRef.current) {
      return refreshInFlightRef.current
    }

    refreshInFlightRef.current = (async () => {
      try {
        const result = await cookieAuthService.refreshSession()
        if (result.success) return true
        if (result.status === 401) {
          await signOut()
        }
        return false
      } catch (err) {
        console.error('Session refresh error:', err)
        return false
      } finally {
        refreshInFlightRef.current = null
      }
    })()

    return refreshInFlightRef.current
  }, [signOut])

  const startSessionRefreshTimer = useCallback(() => {
    if (refreshIntervalRef.current) return
    // Access token is 7d; refresh proactively every 45 min so long sessions stay warm.
    refreshIntervalRef.current = setInterval(async () => {
      const success = await refreshSession()
      if (!success) {
        stopSessionRefreshTimer()
      }
    }, 45 * 60 * 1000)
  }, [refreshSession, stopSessionRefreshTimer])

  useEffect(() => {
    setIsClient(true)
  }, [])

  useEffect(() => {
    if (!isClient) return

    if (isPublicPath(pathname)) {
      setLoading(false)
      return
    }

    if (authInitializedRef.current) {
      setLoading(false)
      return
    }

    let cancelled = false

    const initializeAuth = async () => {
      try {
        const validation = await cookieAuthService.validateSessionFromCookies()
        if (cancelled) return

        if (validation.valid) {
          setUser(validation.user)
          setVendor(validation.vendor)
          setSessionToken('cookie_based')
          setError(null)
          authInitializedRef.current = true

          if (validation.vendor?.status === 'approved') {
            startSessionRefreshTimer()
          }
        } else {
          setUser(null)
          setVendor(null)
          setSessionToken(null)
        }
      } catch (err) {
        if (cancelled) return
        setError(err.message)
        setUser(null)
        setVendor(null)
        setSessionToken(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    initializeAuth()

    return () => {
      cancelled = true
    }
  }, [isClient, pathname, startSessionRefreshTimer])

  // Timer cleanup for the lifetime of AuthProvider
  useEffect(() => {
    return () => {
      stopSessionRefreshTimer()
    }
  }, [stopSessionRefreshTimer])

  // Turn a successful sign-in / sign-up response into session state + routing hint
  const finishSignIn = (data) => {
    if (!data.success) {
      setError(data.error || 'Sign-in failed')
      return { success: false, error: data.error || 'Sign-in failed' }
    }
    setUser(data.user || null)
    setVendor(data.vendor || null)
    setSessionToken('cookie_based')
    authInitializedRef.current = true
    if (data.vendor?.status === 'approved') startSessionRefreshTimer()
    if (data.needsApplication) return { success: true, requiresApplication: true, user: data.user }
    if (data.requiresApproval) return { success: true, requiresApproval: true, vendor: data.vendor }
    return { success: true, user: data.user, vendor: data.vendor }
  }

  const withLoading = async (fn) => {
    try {
      setLoading(true)
      setError(null)
      return await fn()
    } catch (err) {
      setError(err.message)
      return { success: false, error: err.message }
    } finally {
      setLoading(false)
    }
  }

  // Email + password sign-in (no email code)
  const signIn = (email, password) => withLoading(async () => finishSignIn(await cookieAuthService.signIn(email, password)))

  // Create account, step 2: the emailed code creates the account and signs in
  const verifySignup = (email, code) => withLoading(async () => finishSignIn(await cookieAuthService.verifySignup(email, code)))

  const validateCurrentSession = async () => {
    if (!sessionToken) return false
    try {
      const validation = await cookieAuthService.validateSessionFromCookies()
      if (!validation.valid) {
        const refreshResult = await refreshSession()
        return !!refreshResult
      }
      return true
    } catch (validationError) {
      console.error('Session validation error:', validationError)
      return true
    }
  }

  const fetchVendorProfile = async () => {
    try {
      const validation = await cookieAuthService.validateSessionFromCookies()
      if (validation.valid && validation.vendor) {
        setVendor(validation.vendor)
        return validation.vendor
      }
      setVendor(null)
      return null
    } catch (profileError) {
      console.error('Error fetching vendor profile:', profileError)
      return null
    }
  }

  const value = {
    user,
    vendor,
    loading,
    error,
    sessionToken,
    signIn,
    verifySignup,
    signOut,
    handleSessionExpired,
    refreshSession,
    validateCurrentSession,
    fetchVendorProfile,
    isAuthenticated: !!user,
    isVendor: !!vendor,
    isApprovedVendor: vendor?.status === 'approved',
    vendorId: vendor?.id,
    businessName: vendor?.business_name,
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
