// Calendar days are always the device's local day, never UTC. toISOString()
// shifts the date for anyone not on UTC, so don't use it to build date keys.

export function localDateKey(d: Date): string {
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

// new Date('YYYY-MM-DD') parses as UTC midnight, which is the previous day
// in the Americas. This keeps the key on its local day.
export function parseLocalDate(key: string): Date {
  return new Date(key + 'T00:00:00');
}
