import { NextResponse } from 'next/server'
import { getBesmartBaseUrl } from '@/lib/besmart-auth'

// Proxies the email-OTP request to the BeSmart Django API. Keeps the API URL
// server-side and the response identical whether or not the account exists.
export async function POST(request) {
  try {
    const { email } = await request.json()
    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 })
    }

    const res = await fetch(`${getBesmartBaseUrl()}/api/auth/request-otp/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, purpose: 'login' }),
    })

    let data = {}
    try { data = await res.json() } catch { /* ignore */ }

    if (!res.ok) {
      return NextResponse.json(
        { error: data.error || 'Could not send the verification code.' },
        { status: res.status },
      )
    }
    return NextResponse.json({ success: true, message: data.message || 'Code sent.' })
  } catch (error) {
    console.error('request-otp proxy error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
