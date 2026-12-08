import { besmartRequest } from '@/lib/besmart-api'
import { djangoError } from '@/lib/vendor-session'

// POST { currentPassword, newPassword }: change the signed-in vendor's password
// (Django checks the current one).
export async function POST(request) {
  try {
    const { currentPassword, newPassword } = await request.json()
    if (!currentPassword || !newPassword) {
      return Response.json({ error: 'Current and new password are required' }, { status: 400 })
    }
    const { response, error, status } = await besmartRequest('/api/auth/password/change/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ current_password: currentPassword, password: newPassword }),
    })
    if (error) return Response.json({ error }, { status: status || 401 })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      return Response.json({ error: djangoError(data, 'Failed to update password') }, { status: response.status })
    }
    return Response.json({ success: true, message: data.message || 'Password updated successfully' })
  } catch (err) {
    console.error('change-password error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
