export class UpstreamError extends Error {
  constructor(status, body) {
    super(body?.error ?? 'Błąd usługi api-service');
    this.status = status;
    this.body = body;
  }
}

export function createApiClient({ baseUrl, internalKey }) {
  const headers = { 'content-type': 'application/json', 'x-internal-key': internalKey };

  return {
    async createCustomer(data) {
      const res = await fetch(`${baseUrl}/internal/customers`, {
        method: 'POST',
        headers,
        body: JSON.stringify(data),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new UpstreamError(res.status, body);
      return body._id;
    },

    async deleteCustomer(id) {
      await fetch(`${baseUrl}/internal/customers/${id}`, { method: 'DELETE', headers });
    },
  };
}
