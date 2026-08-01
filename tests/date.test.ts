import { describe, expect, it } from 'vitest';
import { formatDate, toISODate } from '../src/lib/date';

describe('formatDate', () => {
  it('formats a date for display', () => {
    expect(formatDate(new Date('2026-08-01T00:00:00Z'))).toBe('August 1, 2026');
  });

  it('does not shift the day across timezones', () => {
    expect(formatDate(new Date('2026-01-01T00:30:00Z'))).toBe('January 1, 2026');
  });
});

describe('toISODate', () => {
  it('returns a date-only ISO string', () => {
    expect(toISODate(new Date('2026-08-01T13:45:12Z'))).toBe('2026-08-01');
  });
});
