import { NextResponse } from 'next/server'
import { getBesmartBaseUrl, getRefreshToken, clearAuthCookies } from '@/lib/besmart-auth'

/** Log out: blacklist the refresh token on the server, then clear cookies. */
export async function POST() {
  try {
    const refresh = await getRefreshToken()
    if (refresh) {
      try {
        await fetch(`${getBesmartBaseUrl()}/api/auth/jwt/blacklist/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh }),
        })
      } catch {
        // best-effort; cookies are cleared regardless
      }
    }
    await clearAuthCookies()
    return NextResponse.json({ success: true, message: 'Logout successful' })
  } catch (error) {
    console.error('Logout error:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
