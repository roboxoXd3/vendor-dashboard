import { besmartRequest, parseBesmartError } from '@/lib/besmart-api'

/**
 * "Quick" vendor application (the default Apply-as-Vendor flow). Same as
 * /api/vendor-application but fills defaults for the fields the quick form
 * doesn't ask for. Uses the Django JWT session and Django's register endpoint.
 */
export async function POST(request) {
  try {
    const body = await request.json()

    // Account email as the default business email
    let userEmail = null
    const me = await besmartRequest('/api/auth/me/')
    if (me.error) return Response.json({ error: me.error }, { status: me.status || 401 })
    if (me.response.ok) userEmail = (await me.response.json()).email

    const payload = {
      business_name: body.businessName,
      business_description: body.businessDescription || 'No description provided',
      business_email: body.businessEmail || userEmail,
      business_phone: body.businessPhone || null,
      business_address: body.businessAddress || 'Address to be updated',
      business_type: body.businessType || 'individual',
      business_registration_number: body.businessRegistrationNumber || null,
      tax_id: body.taxId || null,
      payment_method_preference: body.paymentMethodPreference || 'bank_transfer',
      bank_account_info: body.bankAccountInfo || null,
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
        { error: data.error || (await parseBesmartError(response, data)) || 'Failed to create vendor profile' },
        { status: response.status === 400 ? 400 : response.status },
      )
    }

    const prof = await besmartRequest('/api/vendors/profile/')
    const vendor = prof.response && prof.response.ok ? await prof.response.json() : null

    return Response.json({
      success: true,
      message: 'Vendor profile created successfully',
      vendor: {
        id: vendor?.id ?? null,
        business_name: vendor?.business_name ?? payload.business_name,
        status: vendor?.status ?? 'pending',
        verification_status: vendor?.verification_status ?? 'unverified',
        created_at: vendor?.created_at ?? null,
      },
    })
  } catch (err) {
    console.error('Create vendor profile error:', err)
    return Response.json({ error: 'Internal server error' }, { status: 500 })
  }
}
