// Browser-side calls to the local server. Adds the session token to anything that changes
// state, and turns error responses into ApiError with the server's message.
import { SECURITY, SESSION_TOKEN_HEADER, SESSION_TOKEN_META } from '@config/app_config';
import { SERVER_TEXT } from '@config/ui_text';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function sessionToken(): string {
  return (
    document.querySelector(`meta[name="${SESSION_TOKEN_META}"]`)?.getAttribute('content') ?? ''
  );
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (!(SECURITY.safeMethods as readonly string[]).includes(method)) {
    headers[SESSION_TOKEN_HEADER] = sessionToken();
  }
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (data as { error?: { code?: string; message?: string } } | null)?.error;
    throw new ApiError(
      error?.message ?? SERVER_TEXT.internal,
      response.status,
      error?.code ?? 'unknown',
    );
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
};
