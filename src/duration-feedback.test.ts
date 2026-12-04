import { describe, it, expect } from 'vitest';
import { checkAvailability, type Booking } from './availability';

const BOOKINGS: readonly Booking[] = Object.freeze([
  Object.freeze({ id: 'b1', title: 'Intro to Algorithms', organizer: 'Prof. Lin', start: 600, end: 660 }),
]);
const NOW = 540; // 09:00

describe('Issue #2 - feedback for duration over 120 minutes', () => {
  it('D1 121 minutes: TOO_LONG with a clear message naming the latest allowed end', () => {
    const before = JSON.stringify(BOOKINGS);
    const r = checkAvailability(690, 811, NOW, false, BOOKINGS); // 11:30-13:31
    expect(r.available).toBe(false);
    expect(r.codes).toEqual(['TOO_LONG']);
    expect(r.reasons[0]).toBe(
      'Duration is 121 minutes, which exceeds the 120-minute maximum. Choose an end time no later than 13:30 (exactly 120 minutes is allowed) or split it into two bookings.',
    );
    expect(JSON.stringify(BOOKINGS)).toBe(before);
  });

  it('D2 exactly 120 minutes is still available', () => {
    expect(checkAvailability(690, 810, NOW, false, BOOKINGS).available).toBe(true);
  });

  it('D3 0 minutes (start = end) is still INVALID_RANGE, not TOO_LONG', () => {
    expect(checkAvailability(690, 690, NOW, false, BOOKINGS).codes).toEqual(['INVALID_RANGE']);
  });
    it('D4 180 minutes from 15:00 names 17:00 as the latest end', () => {
    const r = checkAvailability(900, 1080, NOW, false, BOOKINGS);
    expect(r.codes).toEqual(['TOO_LONG']);
    expect(r.reasons[0]).toContain('Duration is 180 minutes');
    expect(r.reasons[0]).toContain('no later than 17:00');
  });
});
