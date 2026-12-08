import { getBesmartBaseUrl, getBesmartAuthToken } from '@/lib/besmart-auth'
import { isValidProductId } from '@/lib/validators'

export { isValidProductId, getBesmartBaseUrl, getBesmartAuthToken }

async function executeBesmartFetch(path, options, accessToken) {
  const url = `${getBesmartBaseUrl()}${path}`
  const headers = new Headers(options.headers || {})
  headers.set('Authorization', `Bearer ${accessToken}`)
  return fetch(url, { ...options, headers })
}

export async function besmartRequest(path, options = {}) {
  const auth = await getBesmartAuthToken()
  if (auth.error) {
    return { response: null, error: auth.error, status: auth.status }
  }

  let response = await executeBesmartFetch(path, options, auth.accessToken)

  // Retry once with a freshly refreshed token if Django rejects auth.
  if (response.status === 401 || response.status === 403) {
    const refreshed = await getBesmartAuthToken({ forceRefresh: true })
    if (!refreshed.error && refreshed.accessToken !== auth.accessToken) {
      response = await executeBesmartFetch(path, options, refreshed.accessToken)
    }
  }

  return { response, error: null, status: response.status }
}

function extractBesmartTextError(rawText) {
  if (!rawText || typeof rawText !== 'string') return null

  const decoded = rawText
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')

  const htmlException = decoded.match(
    /<pre class="exception_value">([\s\S]*?)<\/pre>/i
  )?.[1]
  if (htmlException) {
    return htmlException.trim().split('\n')[0]
  }

  const plainException = decoded.match(/Exception Value:\s*(.+)/i)?.[1]
  if (plainException) {
    return plainException.trim()
  }

  const programmingError = decoded.match(
    /ProgrammingError[^\n]*\n([\s\S]*?)(?:\n\n|DETAIL:|Request Method:)/
  )?.[1]
  if (programmingError) {
    const firstLine = programmingError.trim().split('\n').find(Boolean)
    if (firstLine) return firstLine.trim()
  }

  return null
}

export function formatBesmartErrorMessage(message) {
  if (!message) return message

  if (message.includes('search_vector')) {
    return (
      'BeSmart cannot create new products right now (search_vector database error on the API server). ' +
      'Please ask the backend team to mark search_vector as read-only in ProductDetailSerializer, then retry. ' +
      'Editing existing products and uploading images/videos still works.'
    )
  }

  return message
}

export async function parseBesmartError(response, parsedData = null, rawText = null) {
  const extractFromObject = (data) => {
    if (!data || typeof data !== 'object') return null

    const direct =
      data.detail ||
      data.error ||
      data.message ||
      (Array.isArray(data.non_field_errors) ? data.non_field_errors.join(', ') : null)
    if (direct) return typeof direct === 'string' ? direct : JSON.stringify(direct)

    const fieldErrors = Object.entries(data)
      .filter(([key]) => !['detail', 'error', 'message', 'non_field_errors', 'status'].includes(key))
      .flatMap(([field, value]) => {
        if (Array.isArray(value)) return value.map((msg) => `${field}: ${msg}`)
        if (typeof value === 'string') return [`${field}: ${value}`]
        return []
      })

    if (fieldErrors.length > 0) return fieldErrors.join('; ')
    return null
  }

  const fromParsed = extractFromObject(parsedData)
  if (fromParsed) return formatBesmartErrorMessage(fromParsed)

  if (rawText) {
    const fromText = extractBesmartTextError(rawText)
    if (fromText) return formatBesmartErrorMessage(fromText)
  }

  if (response) {
    try {
      const data = parsedData || (await response.json())
      const message = extractFromObject(data)
      if (message) return formatBesmartErrorMessage(message)
    } catch {
      try {
        const text = rawText ?? (await response.text())
        const fromText = extractBesmartTextError(text)
        if (fromText) return formatBesmartErrorMessage(fromText)
      } catch {
        // fall through
      }
    }
    return formatBesmartErrorMessage(response.statusText || 'Request failed')
  }

  return 'Request failed'
}

export function appendFileToFormData(formData, fieldName, file) {
  if (!file || typeof file === 'string') return
  const fileName = file.name || 'upload.jpg'
  formData.append(fieldName, file, fileName)
}
