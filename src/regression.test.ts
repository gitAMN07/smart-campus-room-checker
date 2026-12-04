import { describe, it, expect } from 'vitest';
import { checkAvailability, type Booking } from './availability';
import { getExplanation, createMockExplanationAdapter } from './explanation';
const NOW = 9 * 60;
const t = (h: number, m = 0) => h * 60 + m;
const freshBookings = (): Booking[] => [
  { id: 'b1', title: 'Intro to Algorithms', organizer: 'Prof. Lin', start: t(10), end: t(11) },
];
describe('Regression - overlap boundaries and input immutability', () => {
  it('R01 frozen bookings array does not throw (no mutation of input)', () => {
    const bookings = Object.freeze(freshBookings()) as readonly Booking[];
    expect(() => checkAvailability(t(12), t(13), NOW, false, bookings)).not.toThrow();
    expect(() => checkAvailability(t(10, 30), t(11, 30), NOW, false, bookings)).not.toThrow();
  });
  it('R02 a check does not reserve the slot for the next check', () => {
    const bookings = freshBookings();
    checkAvailability(t(11), t(12), NOW, false, bookings);
    expect(checkAvailability(t(11), t(12), NOW, false, bookings).available).toBe(true);
    expect(checkAvailability(t(12), t(13), NOW, false, bookings).available).toBe(true);
    expect(bookings).toHaveLength(1);
  });
  it('R03 one-minute overlap at either edge is still rejected', () => {
    expect(checkAvailability(t(9, 30), t(10, 1), NOW, false, freshBookings()).available).toBe(false);
    expect(checkAvailability(t(10, 59), t(12), NOW, false, freshBookings()).available).toBe(false);
  });
  it('R04 touching window returns no overlap reason', () => {
    const r = checkAvailability(t(11), t(12), NOW, false, freshBookings());
    expect(r.reasons.some((m) => m.startsWith('Overlaps'))).toBe(false);
  });

  // R05 — AC1: a start time at or before "now" is in the past and must be rejected.
  it('R05 rejects a start time in the past (AC1)', () => {
    expect(checkAvailability(t(8), t(9), NOW, false, freshBookings()).available).toBe(false);
  });

  // R06 — AC1: a reversed interval (start later than end) is invalid and must be rejected.
  it('R06 rejects a reversed interval where start is after end (AC1)', () => {
    expect(checkAvailability(t(13), t(12), NOW, false, freshBookings()).available).toBe(false);
  });

  // R07 — AC2: a duration of 121 minutes exceeds the 120-minute cap and must be rejected,
  // while exactly 120 minutes is allowed.
  it('R07 rejects 121 minutes but accepts exactly 120 (AC2)', () => {
    expect(checkAvailability(t(12), t(14, 1), NOW, false, freshBookings()).available).toBe(false);
    expect(checkAvailability(t(12), t(14), NOW, false, freshBookings()).available).toBe(true);
  });

  // R08 — AC3: a blocked room is rejected even when the requested window is otherwise free.
  it('R08 rejects an otherwise-free window when the room is blocked (AC3)', () => {
    expect(checkAvailability(t(12), t(13), NOW, true, freshBookings()).available).toBe(false);
  });

  // R09 — AC4: a window that partially overlaps the existing 10:00-11:00 booking is rejected.
  it('R09 rejects a partial overlap with the existing booking (AC4)', () => {
    expect(checkAvailability(t(10, 30), t(11, 30), NOW, false, freshBookings()).available).toBe(false);
  });

  // R10 — AC4: windows that only touch the booking at an endpoint (11:00-12:00 and 09:30-10:00)
  // are allowed; touching is not overlapping.
  it('R10 allows windows that only touch the booking at an endpoint (AC4)', () => {
    expect(checkAvailability(t(11), t(12), NOW, false, freshBookings()).available).toBe(true);
    expect(checkAvailability(t(9, 30), t(10), NOW, false, freshBookings()).available).toBe(true);
  });

  // R11 — AC5: checking availability never mutates the fixture array or its booking objects,
  // and a frozen input is safe to reuse across repeated checks.
  it('R11 leaves the fixtures unchanged after available and unavailable checks (AC5)', () => {
    const bookings = freshBookings();
    const before = structuredClone(bookings);
    checkAvailability(t(12), t(13), NOW, false, bookings);
    checkAvailability(t(10, 30), t(11, 30), NOW, false, bookings);
    expect(bookings).toEqual(before);
    expect(bookings).toHaveLength(1);
  });

  // R12 — AC1: an end time of 1441 (past 24:00) is out of range and must be rejected.
  it('R12 rejects an end time of 1441 (out of range, AC1)', () => {
    expect(checkAvailability(t(12), 1441, NOW, false, freshBookings()).available).toBe(false);
  });

  // R13 — AC1: non-finite start or end (NaN) is out of range and must be rejected.
  it('R13 rejects NaN start and NaN end (out of range, AC1)', () => {
    expect(checkAvailability(NaN, t(11), NOW, false, freshBookings()).available).toBe(false);
    expect(checkAvailability(t(10), NaN, NOW, false, freshBookings()).available).toBe(false);
  });

  // R14 — Explanation guard: the explanation layer never overrides the deterministic verdict.
  it('R14 the explanation result never changes the deterministic available flag (AC5)', async () => {
    const adapter = createMockExplanationAdapter();
    const verdict = checkAvailability(t(10, 30), t(11, 30), NOW, false, freshBookings());
    expect(verdict.available).toBe(false);
    const ex = await getExplanation(
      { verdict, start: t(10, 30), end: t(11, 30), now: NOW, roomName: 'Room A-101' },
      adapter,
    );
    expect(['ok', 'skipped', 'error']).toContain(ex.kind);
    expect(verdict.available).toBe(false);
  });

  // R15 — Explanation guard: a throwing adapter is caught and produces an error result,
  // never propagating the exception to the caller.
  it('R15 a failing explanation adapter is caught and returns an error result', async () => {
    const throwingAdapter = { async explain() { throw new Error('boom'); } };
    const verdict = checkAvailability(t(12), t(13), NOW, false, freshBookings());
    const ex = await getExplanation(
      { verdict, start: t(12), end: t(13), now: NOW, roomName: 'Room A-101' },
      throwingAdapter,
    );
    expect(ex.kind).toBe('error');
  });
});