import { NextResponse } from 'next/server'
import { getBesmartBaseUrl, setAuthCookies } from '@/lib/besmart-auth'

/**
 * Vendor login — step 2 of the email-OTP flow.
 *
 * Verifies the OTP with the BeSmart Django API, stores the returned Django
 * access/refresh JWTs in httpOnly cookies, then loads the vendor profile from
 * Django (GET /api/vendors/profile/) to drive the approval routing.
 * No Supabase, no vendor_sessions table.
 */
export async function POST(request) {
  try {
    const { email, code } = await request.json()
    if (!email || !code) {
      return NextResponse.json({ error: 'Email and verification code are required' }, { status: 400 })
    }

    const base = getBesmartBaseUrl()

    // 1) Verify OTP -> Django JWTs
    const verifyRes = await fetch(`${base}/api/auth/verify-otp/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code }),
    })
    const verifyData = await verifyRes.json().catch(() => ({}))
    if (!verifyRes.ok) {
      return NextResponse.json(
        { error: verifyData.error || 'The verification code is incorrect or expired.' },
        { status: verifyRes.status === 403 ? 403 : 401 },
      )
    }

    const access = verifyData.access_token || verifyData.access
    const refresh = verifyData.refresh_token || verifyData.refresh
    if (!access || !refresh) {
      return NextResponse.json({ error: 'Login failed (no tokens returned).' }, { status: 502 })
    }

    // 2) Store tokens as httpOnly cookies (this is the vendor session now)
    await setAuthCookies(access, refresh)

    // 3) Load the vendor profile from Django
    let vendor = null
    try {
      const profRes = await fetch(`${base}/api/vendors/profile/`, {
        headers: { Authorization: `Bearer ${access}` },
      })
      if (profRes.ok) {
        vendor = await profRes.json()
      } else if (profRes.status !== 404) {
        console.warn('vendor profile fetch failed:', profRes.status)
      }
    } catch (e) {
      console.warn('vendor profile fetch error:', e?.message)
    }

    const user = verifyData.user || { email }

    // No vendor profile yet -> authenticated, but must complete the application.
    if (!vendor) {
      return NextResponse.json({
        success: true,
        user,
        vendor: null,
        needsApplication: true,
        message: 'Logged in. Please complete your vendor application.',
      })
    }

    const responseData = {
      success: true,
      user: { id: user.id, email: user.email },
      vendor,
      message: `Login successful - vendor status: ${vendor.status}`,
    }
    if (vendor.status === 'pending') responseData.requiresApproval = true
    else if (vendor.status === 'approved') responseData.approved = true

    return NextResponse.json(responseData)
  } catch (error) {
    console.error('Vendor login error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
