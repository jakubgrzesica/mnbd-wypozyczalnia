import { HttpError } from './middleware.js';

export function createAuthClient({ baseUrl, internalKey }) {
  return {
    async deleteUserAccount(customerId) {
      const res = await fetch(`${baseUrl}/internal/users/by-customer/${customerId}`, {
        method: 'DELETE',
        headers: { 'x-internal-key': internalKey },
      });
      if (!res.ok && res.status !== 404) throw new HttpError(502, 'Nie udało się usunąć konta użytkownika');
    },
  };
}
