import { NextResponse } from 'next/server'
import { djangoPost, djangoError, establishVendorSession } from '@/lib/vendor-session'

// Create account, step 2: the emailed code creates the account and signs in.
export async function POST(request) {
  try {
    const { email, code } = await request.json()
    if (!email || !code) {
      return NextResponse.json({ error: 'Email and code are required' }, { status: 400 })
    }
    const { res, data } = await djangoPost('/api/auth/signup/verify/', { email, code })
    if (!res.ok) {
      return NextResponse.json({ error: djangoError(data, 'The code is incorrect or expired.') }, { status: res.status })
    }
    return establishVendorSession(data, email)
  } catch (error) {
    console.error('signup verify proxy error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
