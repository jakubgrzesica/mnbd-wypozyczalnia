const TOKEN_KEY = 'vr_token';

export const session = {
  get token() {
    return sessionStorage.getItem(TOKEN_KEY);
  },
  set(token) {
    sessionStorage.setItem(TOKEN_KEY, token);
  },
  clear() {
    sessionStorage.removeItem(TOKEN_KEY);
  },
};

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error ?? `Błąd ${status}`);
    this.status = status;
    this.details = body?.details;
  }
}

export async function request(path, { method = 'GET', body } = {}) {
  const headers = { 'content-type': 'application/json' };
  if (session.token) headers.authorization = `Bearer ${session.token}`;
  const res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

export const login = (login, password) => request('/auth/login', { method: 'POST', body: { login, password } });
export const me = () => request('/auth/me');
export const listMovies = (params) => request(`/api/movies?${new URLSearchParams(params)}`);
export const getMovie = (id) => request(`/api/movies/${id}`);
