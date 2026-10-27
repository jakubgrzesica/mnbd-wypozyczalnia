export const RENTAL_DAYS = 2;
export const MAX_ACTIVE_RENTALS = 3;

const DAY_MS = 24 * 60 * 60 * 1000;

export function computeDueDate(rentedAt) {
  return new Date(rentedAt.getTime() + RENTAL_DAYS * DAY_MS);
}

export function canRentMore(activeCount) {
  return activeCount < MAX_ACTIVE_RENTALS;
}

export function isOverdue(rental, now = new Date()) {
  return !rental.returnedAt && rental.dueAt < now;
}
