export type Booking = { id: string; title: string; organizer: string; start: number; end: number };
export type ReasonCode =
  | 'ROOM_BLOCKED'
  | 'INVALID_RANGE'
  | 'PAST_START'
  | 'TOO_LONG'
  | 'OVERLAP'
  | 'INVALID_FORMAT';
// `codes` is parallel to `reasons`: codes[i] is the machine-readable code for reasons[i].
export type AvailabilityResult = { available: boolean; reasons: string[]; codes: ReasonCode[] };

export const MAX_DURATION = 120;

function toHHMM(min: number): string {
  const h = Math.floor(min / 60);
  const mm = min % 60;
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  // Touching endpoints do NOT count as overlap.
  return aStart < bEnd && bStart < aEnd;
}

export function checkAvailability(
  start: number,
  end: number,
  now: number,
  blocked: boolean,
  bookings: readonly Booking[],
): AvailabilityResult {
  const reasons: string[] = [];
  const codes: ReasonCode[] = [];

  // AC3 — blocked room overrides everything.
  if (blocked) {
    reasons.push('Room A-101 is currently flagged as blocked and cannot be booked.');
    codes.push('ROOM_BLOCKED');
  }

  // AC1 — range and "after now" checks.
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= end || end > 1440) {
    reasons.push(
      'Requested time is out of range. Start must be earlier than end, and both must fall within 00:00–24:00.',
    );
    codes.push('INVALID_RANGE');
  } else {
    if (start <= now) {
      reasons.push(
        `Start time must be strictly after "now" (${toHHMM(now)}). Requested start ${toHHMM(start)} is not in the future.`,
      );
      codes.push('PAST_START');
    }
  }

  // AC2 — duration cap (only meaningful if range is valid).
  if (end > start && end - start > MAX_DURATION) {
      reasons.push(
        `Duration is ${end - start} minutes, which exceeds the ${MAX_DURATION}-minute maximum. Choose an end time no later than ${toHHMM(start + MAX_DURATION)} (exactly ${MAX_DURATION} minutes is allowed) or split it into two bookings.`,
    );
    codes.push('TOO_LONG');
  }

  // AC4 — overlap with existing bookings (only when range is valid).
  if (end > start && end <= 1440 && start >= 0) {
    const conflicts = bookings.filter((b) => overlaps(start, end, b.start, b.end));
    for (const c of conflicts) {
      reasons.push(
        `Overlaps existing booking "${c.title}" (${toHHMM(c.start)}–${toHHMM(c.end)}, ${c.organizer}).`,
      );
      codes.push('OVERLAP');
    }
  }

  return { available: reasons.length === 0, reasons, codes };
}