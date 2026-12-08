import { NextResponse } from 'next/server'
import { djangoPost, djangoError } from '@/lib/vendor-session'

// Create account, step 1: name + email + password. Django emails a 6-digit code.
export async function POST(request) {
  try {
    const { fullName, email, password } = await request.json()
    if (!fullName || !email || !password) {
      return NextResponse.json({ error: 'Name, email and password are required' }, { status: 400 })
    }
    const { res, data } = await djangoPost('/api/auth/signup/', { full_name: fullName, email, password })
    if (!res.ok) {
      return NextResponse.json({ error: djangoError(data, 'Could not start sign-up.') }, { status: res.status })
    }
    return NextResponse.json({ success: true, message: data.message })
  } catch (error) {
    console.error('signup proxy error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
