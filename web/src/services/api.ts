const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export interface ApiRequestOptions {
  method?: HttpMethod;
  body?: unknown;
  token?: string | null;
}

export interface ApiErrorResponse {
  message: string;
  details?: unknown;
}

export const apiRequest = async <T>(path: string, options: ApiRequestOptions = {}): Promise<T> => {
  const { method = 'GET', body, token } = options;
  const headers: HeadersInit = { 'Content-Type': 'application/json' };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    let errorBody: ApiErrorResponse | undefined;
    try {
      errorBody = await response.json();
    } catch (error) {
      // ignore json parse error
    }

    throw new Error(errorBody?.message ?? 'Unexpected API error');
  }

  if (response.status === 204) {
    return {} as T;
  }

  return response.json() as Promise<T>;
};
