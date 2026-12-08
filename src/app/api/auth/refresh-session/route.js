import { NextResponse } from 'next/server'
import { refreshBesmartTokens } from '@/lib/besmart-auth'

/** Refresh the Django access token using the refresh cookie (rotates cookies). */
export async function POST() {
  try {
    const access = await refreshBesmartTokens()
    if (!access) {
      return NextResponse.json({ success: false, message: 'Invalid or expired session' }, { status: 401 })
    }
    return NextResponse.json({ success: true, sessionToken: 'stored_in_cookie', message: 'Session refreshed' })
  } catch (error) {
    console.error('Error refreshing session:', error)
    return NextResponse.json({ success: false, error: error.message }, { status: 500 })
  }
}
