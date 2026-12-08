import { NextResponse } from 'next/server'
import { djangoPost, djangoError } from '@/lib/vendor-session'

// Forgot password, step 2: code + new password.
export async function POST(request) {
  try {
    const { email, code, password } = await request.json()
    if (!email || !code || !password) {
      return NextResponse.json({ error: 'Email, code and new password are required' }, { status: 400 })
    }
    const { res, data } = await djangoPost('/api/auth/password/reset/confirm/', { email, code, password })
    if (!res.ok) return NextResponse.json({ error: djangoError(data, 'Could not reset the password.') }, { status: res.status })
    return NextResponse.json({ success: true, message: data.message })
  } catch (error) {
    console.error('reset-password proxy error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
