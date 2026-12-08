import { NextResponse } from 'next/server'
import { getBesmartBaseUrl, setAuthCookies } from '@/lib/besmart-auth'

/** POST JSON to the Django API; returns { res, data }. */
export async function djangoPost(path, body) {
  const res = await fetch(`${getBesmartBaseUrl()}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  return { res, data }
}

/** First readable message from a DRF error body ({error} or {field: [msg]}). */
export function djangoError(data, fallback) {
  if (data?.error) return data.error
  const first = data && Object.values(data)[0]
  return (Array.isArray(first) ? first[0] : first) || fallback
}

/**
 * Store the Django tokens as the vendor session (httpOnly cookies) and load
 * the vendor profile to drive routing: no profile -> application, pending ->
 * status page, approved -> dashboard.
 */
export async function establishVendorSession(data, fallbackEmail) {
  const access = data.access_token || data.access
  const refresh = data.refresh_token || data.refresh
  if (!access || !refresh) {
    return NextResponse.json({ error: 'Sign-in failed (no tokens returned).' }, { status: 502 })
  }
  await setAuthCookies(access, refresh)

  let vendor = null
  try {
    const profRes = await fetch(`${getBesmartBaseUrl()}/api/vendors/profile/`, {
      headers: { Authorization: `Bearer ${access}` },
    })
    if (profRes.ok) vendor = await profRes.json()
    else if (profRes.status !== 404) console.warn('vendor profile fetch failed:', profRes.status)
  } catch (e) {
    console.warn('vendor profile fetch error:', e?.message)
  }

  const user = data.user || { email: fallbackEmail }
  if (!vendor) {
    return NextResponse.json({
      success: true,
      user,
      vendor: null,
      needsApplication: true,
      message: 'Signed in. Please complete your vendor application.',
    })
  }
  const body = { success: true, user: { id: user.id, email: user.email }, vendor, message: `Signed in - vendor status: ${vendor.status}` }
  if (vendor.status === 'pending') body.requiresApproval = true
  else if (vendor.status === 'approved') body.approved = true
  return NextResponse.json(body)
}
