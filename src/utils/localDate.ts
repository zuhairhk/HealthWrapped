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

// Moves by calendar days, so clock changes never skip or repeat a day
export function addDays(key: string, days: number): string {
  const d = parseLocalDate(key);
  d.setDate(d.getDate() + days);
  return localDateKey(d);
}

// Days since 1970 for a local date, for things that change once a day
export function dayNumber(date: string): number {
  const d = parseLocalDate(date);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

// "Today", "Yesterday" or "Thu, Dec 10"
export function dayLabel(date: string, today: string): string {
  if (date === today) return 'Today';
  if (date === addDays(today, -1)) return 'Yesterday';
  return parseLocalDate(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}
