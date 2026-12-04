import { describe, it, expect } from 'vitest';
import { checkAvailability, MAX_DURATION, type Booking } from './availability';

// Fixed clock: 09:00 (minutes after midnight)
const NOW = 9 * 60;
const t = (h: number, m = 0) => h * 60 + m;

// Fresh fixture for every test: one existing booking 10:00-11:00
const freshBookings = (): Booking[] => [
  { id: 'b1', title: 'Intro to Algorithms', organizer: 'Prof. Lin', start: t(10), end: t(11) },
];

describe('AC1 - valid time window', () => {
  it('T01 rejects start equal to end', () => {
    expect(checkAvailability(t(12), t(12), NOW, false, freshBookings()).available).toBe(false);
  });
  it('T02 rejects start after end', () => {
    expect(checkAvailability(t(13), t(12), NOW, false, freshBookings()).available).toBe(false);
  });
  it('T03 rejects start in the past', () => {
    expect(checkAvailability(t(8), t(8, 30), NOW, false, freshBookings()).available).toBe(false);
  });
  it('T04 rejects start equal to now', () => {
    expect(checkAvailability(NOW, t(9, 30), NOW, false, freshBookings()).available).toBe(false);
  });
});

describe('AC2 - maximum duration 120 minutes', () => {
  it('T05 accepts exactly 120 minutes', () => {
    expect(MAX_DURATION).toBe(120);
    expect(checkAvailability(t(12), t(14), NOW, false, freshBookings()).available).toBe(true);
  });
  it('T06 rejects 121 minutes', () => {
    expect(checkAvailability(t(12), t(14, 1), NOW, false, freshBookings()).available).toBe(false);
  });
  it('T16: 11:30 + 121 min -> new max-length message, bookings unchanged', () => {
  const bookings = freshBookings();
  const before = structuredClone(bookings);
  const r = checkAvailability(t(11, 30), t(11, 30) + 121, NOW, false, bookings);
  expect(r.available).toBe(false);
  expect(r.codes).toContain('INVALID_DURATION');
  expect(r.reasons).toContain(
    'Bookings can be at most 120 minutes. You entered 121 minutes - shorten the booking or split it into two.',
  );
  expect(bookings).toEqual(before);
});
});

describe('AC3 - blocked room', () => {
  it('T07 rejects a free window when the room is blocked', () => {
    expect(checkAvailability(t(12), t(13), NOW, true, freshBookings()).available).toBe(false);
  });
});

describe('AC4 - overlaps', () => {
  it('T08 rejects a partial overlap', () => {
    expect(checkAvailability(t(10, 30), t(11, 30), NOW, false, freshBookings()).available).toBe(false);
  });
  it('T09 rejects a window inside the booking', () => {
    expect(checkAvailability(t(10, 15), t(10, 45), NOW, false, freshBookings()).available).toBe(false);
  });
  it('T10 rejects a window covering the booking', () => {
    expect(checkAvailability(t(9, 30), t(11, 30), NOW, false, freshBookings()).available).toBe(false);
  });
  it('T11 allows a window touching the booking end (11:00-12:00)', () => {
    expect(checkAvailability(t(11), t(12), NOW, false, freshBookings()).available).toBe(true);
  });
  it('T12 allows a window touching the booking start (09:30-10:00)', () => {
    expect(checkAvailability(t(9, 30), t(10), NOW, false, freshBookings()).available).toBe(true);
  });
});

describe('AC5 - result only, no data changes', () => {
  it('T13 does not change the bookings array (available case)', () => {
    const bookings = freshBookings();
    const before = structuredClone(bookings);
    checkAvailability(t(12), t(13), NOW, false, bookings);
    expect(bookings).toEqual(before);
  });
  it('T14 does not change the bookings array (unavailable case)', () => {
    const bookings = freshBookings();
    const before = structuredClone(bookings);
    checkAvailability(t(10, 30), t(11, 30), NOW, false, bookings);
    expect(bookings).toEqual(before);
  });
  it('T15 repeated calls give the same result', () => {
    const bookings = freshBookings();
    const first = checkAvailability(t(12), t(13), NOW, false, bookings).available;
    const second = checkAvailability(t(12), t(13), NOW, false, bookings).available;
    expect(first).toBe(true);
    expect(second).toBe(true);
  });
});
