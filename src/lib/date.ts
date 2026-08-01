const displayFormatter = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  timeZone: 'UTC',
});

/** Human-readable date, e.g. 'August 1, 2026'. */
export function formatDate(date: Date): string {
  return displayFormatter.format(date);
}

/** Date-only ISO string for <time datetime> and structured data. */
export function toISODate(date: Date): string {
  return date.toISOString().slice(0, 10);
}
