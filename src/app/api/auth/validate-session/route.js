import { NextResponse } from 'next/server'
import { getBesmartBaseUrl, getBesmartAuthToken } from '@/lib/besmart-auth'

/**
 * Validate the current session: ensure we have a valid Django access token
 * (refreshing via cookie if needed), then load the user + vendor profile from
 * the BeSmart Django API.
 */
export async function GET() {
  try {
    const auth = await getBesmartAuthToken()
    if (auth.error) {
      return NextResponse.json({ valid: false, message: auth.error })
    }
    const base = getBesmartBaseUrl()
    const headers = { Authorization: `Bearer ${auth.accessToken}` }

    const meRes = await fetch(`${base}/api/auth/me/`, { headers })
    if (!meRes.ok) {
      return NextResponse.json({ valid: false, message: 'Invalid or expired session' })
    }
    const user = await meRes.json()

    let vendor = null
    const profRes = await fetch(`${base}/api/vendors/profile/`, { headers })
    if (profRes.ok) vendor = await profRes.json()

    return NextResponse.json({
      valid: true,
      user: { id: user.id, email: user.email, created_at: user.date_joined },
      vendor,
      needsApplication: !vendor,
    })
  } catch (error) {
    console.error('Error validating session:', error)
    return NextResponse.json({ valid: false, error: error.message }, { status: 500 })
  }
}
