// Small wrapper around fetch for talking to the Express API.
// - always sends the auth cookie (credentials: 'include')
// - turns error responses into an ApiError with the server's message and field errors

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

export class ApiError extends Error {
  constructor(status, message, errors = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors; // [{ field, message }]
  }
}

async function request(method, path, body) {
  const isFormData = body instanceof FormData;

  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      credentials: 'include',
      headers: body && !isFormData ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }

  const data = res.status === 204 ? null : await res.json().catch(() => null);

  if (!res.ok) {
    const fallback =
      res.status >= 500
        ? "The server isn't responding right now. Try again in a moment."
        : 'Something went wrong with that request.';
    throw new ApiError(res.status, data?.message ?? fallback, data?.errors ?? []);
  }

  return data;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  patch: (path, body) => request('PATCH', path, body),
  delete: (path) => request('DELETE', path),
};

// { email: 'Enter a valid email address', ... } — handy for showing errors under each field
export function getFieldErrors(error) {
  return Object.fromEntries((error?.errors ?? []).map((e) => [e.field, e.message]));
}
