const API_BASE =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api/v1'

let csrfToken: string | null = null

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export interface AuthUser {
  id: string
  name: string
  email: string
  createdAt: string
}

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }

  const method = (options.method || 'GET').toUpperCase()
  if (csrfToken && !['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    headers.set('X-CSRF-Token', csrfToken)
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  })

  if (!response.ok) {
    const responseText = await response.text()
    let message = `Request failed (${response.status})`
    if (responseText) {
      try {
        const error = JSON.parse(responseText) as {
          message?: string | string[]
        }
        if (Array.isArray(error.message)) {
          message = error.message.join(', ')
        } else if (error.message) {
          message = error.message
        } else {
          message = responseText
        }
      } catch {
        message = responseText
      }
    }
    throw new ApiError(message, response.status)
  }

  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}

function jsonBody(value: unknown): string {
  return JSON.stringify(value)
}

export const api = {
  async csrf(): Promise<string> {
    const result = await request<{ csrfToken: string }>('/auth/csrf')
    csrfToken = result.csrfToken
    return result.csrfToken
  },

  me(): Promise<AuthUser> {
    return request<AuthUser>('/auth/me')
  },

  async login(input: {
    email: string
    password: string
  }): Promise<AuthUser> {
    const result = await request<{ user: AuthUser; csrfToken: string }>(
      '/auth/login',
      { method: 'POST', body: jsonBody(input) },
    )
    csrfToken = result.csrfToken
    return result.user
  },

  register(input: {
    name: string
    email: string
    password: string
  }): Promise<{ message: string }> {
    return request('/auth/register', {
      method: 'POST',
      body: jsonBody(input),
    })
  },

  verifyEmail(token: string): Promise<void> {
    return request('/auth/verification/verify', {
      method: 'POST',
      body: jsonBody({ token }),
    })
  },

  resendVerification(email: string): Promise<{ message: string }> {
    return request('/auth/verification/resend', {
      method: 'POST',
      body: jsonBody({ email }),
    })
  },

  async logout(): Promise<void> {
    await request<void>('/auth/logout', { method: 'POST' })
    csrfToken = null
  },

  requestPasswordReset(email: string): Promise<{ message: string }> {
    return request('/auth/password/forgot', {
      method: 'POST',
      body: jsonBody({ email }),
    })
  },

  async resetPassword(token: string, password: string): Promise<void> {
    await request<void>('/auth/password/reset', {
      method: 'POST',
      body: jsonBody({ token, password }),
    })
    csrfToken = null
  },

  createCheckIn(connectionLevel: string, note?: string): Promise<unknown> {
    return request('/check-ins', {
      method: 'POST',
      body: jsonBody({ connectionLevel, note }),
    })
  },

  guidance(message: string, tone = 'gentle'): Promise<unknown> {
    return request('/conversations/guidance', {
      method: 'POST',
      body: jsonBody({ message, tone }),
    })
  },

  stories(): Promise<unknown[]> {
    return request('/stories')
  },

  createStory(input: Record<string, unknown>): Promise<unknown> {
    return request('/stories', {
      method: 'POST',
      body: jsonBody(input),
    })
  },

  react(id: string): Promise<unknown> {
    return request(`/stories/${encodeURIComponent(id)}/reactions`, {
      method: 'POST',
    })
  },

  comment(id: string, body: string): Promise<unknown> {
    return request(`/stories/${encodeURIComponent(id)}/comments`, {
      method: 'POST',
      body: jsonBody({ body }),
    })
  },

  report(input: Record<string, unknown>): Promise<unknown> {
    return request('/reports', {
      method: 'POST',
      body: jsonBody(input),
    })
  },
}
