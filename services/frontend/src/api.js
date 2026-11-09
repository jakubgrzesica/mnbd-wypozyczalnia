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
    const details = body?.details ? ': ' + Object.values(body.details).join(', ') : '';
    super((body?.error ?? `Błąd ${status}`) + details);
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

const query = (params) => new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null));

export const login = (login, password) => request('/auth/login', { method: 'POST', body: { login, password } });
export const register = (data) => request('/auth/register', { method: 'POST', body: data });
export const me = () => request('/auth/me');

export const listMovies = (params) => request(`/api/movies?${query(params)}`);
export const getMovie = (id) => request(`/api/movies/${id}`);
export const createMovie = (data) => request('/api/movies', { method: 'POST', body: data });
export const updateMovie = (id, data) => request(`/api/movies/${id}`, { method: 'PUT', body: data });
export const deleteMovie = (id) => request(`/api/movies/${id}`, { method: 'DELETE' });

export const listCustomers = (params = {}) => request(`/api/customers?${query(params)}`);
export const createCustomer = (data) => request('/api/customers', { method: 'POST', body: data });
export const updateCustomer = (id, data) => request(`/api/customers/${id}`, { method: 'PUT', body: data });
export const deleteCustomer = (id) => request(`/api/customers/${id}`, { method: 'DELETE' });

export const listRentals = (params) => request(`/api/rentals?${query(params)}`);
export const rentMovie = (data) => request('/api/rentals', { method: 'POST', body: data });
export const returnRental = (id) => request(`/api/rentals/${id}/return`, { method: 'POST' });
