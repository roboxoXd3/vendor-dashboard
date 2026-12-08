import { NextResponse } from 'next/server'
import { djangoPost, djangoError } from '@/lib/vendor-session'

// Forgot password, step 1: Django emails a reset code (same answer for unknown emails).
export async function POST(request) {
  try {
    const { email } = await request.json()
    if (!email) return NextResponse.json({ error: 'Email is required' }, { status: 400 })
    const { res, data } = await djangoPost('/api/auth/password/reset/', { email })
    if (!res.ok) return NextResponse.json({ error: djangoError(data, 'Could not send the code.') }, { status: res.status })
    return NextResponse.json({ success: true, message: data.message })
  } catch (error) {
    console.error('forgot-password proxy error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
