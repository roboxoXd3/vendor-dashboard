import { besmartRequest, parseBesmartError } from '@/lib/besmart-api'

// Vendor application status + submission, via the BeSmart Django API.
// Auth is the Django JWT cookie (lib/besmart-auth) — no Supabase, no vendor_sessions.

const STATUS_FIELDS = [
  'id', 'business_name', 'business_type', 'business_phone', 'status', 'verification_status',
  'created_at', 'updated_at', 'admin_notes', 'rejection_reason',
]

export async function GET() {
  try {
    const { response, error, status } = await besmartRequest('/api/vendors/profile/')
    if (error) return Response.json({ error }, { status: status || 401 })
    if (response.status === 404) return Response.json({ hasApplication: false })
    if (!response.ok) {
      return Response.json({ error: await parseBesmartError(response) }, { status: response.status })
    }
    const vendor = await response.json()
    const picked = Object.fromEntries(STATUS_FIELDS.map((k) => [k, vendor[k] ?? null]))
    return Response.json({ hasApplication: true, vendor: picked })
  } catch (err) {
    console.error('Get vendor application error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const body = await request.json()
    const payload = {
      business_name: body.businessName,
      business_description: body.businessDescription,
      business_email: body.businessEmail,
      business_phone: body.businessPhone || null,
      business_address: typeof body.businessAddress === 'string'
        ? body.businessAddress
        : JSON.stringify(body.businessAddress ?? ''),
      business_type: body.businessType,
      business_registration_number: body.businessRegistrationNumber || null,
      tax_id: body.taxId || null,
      payment_method_preference: body.paymentMethodPreference || 'bank_transfer',
      bank_account_info: body.paymentMethodPreference === 'bank_transfer' ? (body.bankAccountInfo || null) : null,
    }

    const { response, error, status } = await besmartRequest('/api/vendors/register/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (error) return Response.json({ error }, { status: status || 401 })

    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      return Response.json(
        { error: data.error || (await parseBesmartError(response, data)) || 'Failed to submit application. Please try again.' },
        { status: response.status === 400 ? 400 : response.status },
      )
    }

    // Django returns the serializer fields; read status/id back from the profile.
    const prof = await besmartRequest('/api/vendors/profile/')
    const vendor = prof.response && prof.response.ok ? await prof.response.json() : null

    return Response.json({
      success: true,
      message: 'Vendor application submitted successfully',
      vendor: {
        id: vendor?.id ?? null,
        business_name: vendor?.business_name ?? data.business_name,
        status: vendor?.status ?? 'pending',
        created_at: vendor?.created_at ?? null,
      },
    })
  } catch (err) {
    console.error('Vendor application processing error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
