import { NextResponse } from 'next/server'
import { djangoPost, djangoError, establishVendorSession } from '@/lib/vendor-session'

/**
 * Vendor sign-in: email + password, checked by Django (/api/auth/login/).
 * No email code on sign-in. Accounts without a vendor application can still
 * sign in so they can apply.
 */
export async function POST(request) {
  try {
    const { email, password } = await request.json()
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 })
    }
    const { res, data } = await djangoPost('/api/auth/login/', { email, password })
    if (!res.ok) {
      return NextResponse.json({ error: djangoError(data, 'Invalid email or password.') }, { status: res.status })
    }
    return establishVendorSession(data, email)
  } catch (error) {
    console.error('Vendor login error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
