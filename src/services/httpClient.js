// Shared HTTP helper. Each backend gets its own client with its own base URL and its own "service down" message,
// so one service being down never makes the other look broken. No API keys ever live in the browser.

export class ApiError extends Error {
  constructor(message, { code = 'error', status = 0, details = null, service = null, requestId = null } = {}) {
    super(message)
    this.code = code
    this.status = status
    this.details = details
    this.service = service
    this.requestId = requestId
  }
}

async function handle(res, service) {
  if (res.ok) {
    const type = res.headers.get('content-type') || ''
    return type.includes('application/json') ? res.json() : res.blob()
  }
  let body = null
  try {
    body = await res.json()
  } catch {
    /* not JSON */
  }
  const err = body?.error
  throw new ApiError(err?.message || `Request failed (HTTP ${res.status}).`, {
    code: err?.code || 'http_error',
    status: res.status,
    details: err?.details,
    service,
    requestId: err?.request_id || res.headers.get('x-request-id'),
  })
}

// X-Requested-With is the app's CSRF header: the Education service refuses account changes without it.
const JSON_HEADERS = { 'Content-Type': 'application/json', 'X-Requested-With': 'bhasha' }

export function createClient({ baseUrl, prefix = '', service, downMessage }) {
  async function request(path, options = {}) {
    if (typeof navigator !== 'undefined' && !navigator.onLine && options.method && options.method !== 'GET') {
      throw new ApiError('You are offline. AI features need an internet connection. Saved materials still work offline.', {
        code: 'offline',
        service,
      })
    }
    let res
    try {
      // credentials: the Education service's login cookie (httpOnly) must travel with cross-origin requests in development.
      res = await fetch(`${baseUrl}${prefix}${path}`, { credentials: 'include', ...options })
    } catch {
      throw new ApiError(downMessage, { code: 'service_unreachable', service })
    }
    return handle(res, service)
  }
  return {
    request,
    get: (path) => request(path),
    post: (path, body) => request(path, { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify(body ?? {}) }),
    del: (path) => request(path, { method: 'DELETE', headers: { 'X-Requested-With': 'bhasha' } }),
    upload: (path, form) => request(path, { method: 'POST', body: form }),
    url: (path) => `${baseUrl}${prefix}${path}`,
  }
}
