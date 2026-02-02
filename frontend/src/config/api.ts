export const API_BASE_URL = import.meta.env.VITE_API_URL || ''

export const api = {
  health: `${API_BASE_URL}/api/health`,
  projects: `${API_BASE_URL}/api/projects`,
  transcription: (projectId: string) => `${API_BASE_URL}/api/transcription/${projectId}`,
  clips: (projectId: string) => `${API_BASE_URL}/api/clips/${projectId}/clips`,
  ai: (projectId: string) => `${API_BASE_URL}/api/ai/${projectId}`,
}

export async function fetchApi<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }))
    throw new Error(error.error || `HTTP ${response.status}`)
  }

  return response.json()
}
