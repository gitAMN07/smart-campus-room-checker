import { describe, it, expect } from 'vitest';
import {
  getExplanation,
  createMockExplanationAdapter,
  type ExplanationAdapter,
  type ExplanationRequest,
} from './explanation';
import { checkAvailability, type Booking } from './availability';

const NOW = 9 * 60;
const t = (h: number, m = 0) => h * 60 + m;
const freshBookings = (): Booking[] => [
  { id: 'b1', title: 'Intro to Algorithms', organizer: 'Prof. Lin', start: t(10), end: t(11) },
];

function req(verdict: ReturnType<typeof checkAvailability>, start: number, end: number): ExplanationRequest {
  return { verdict, start, end, now: NOW, roomName: 'Room A-101' };
}

describe('E01 Mock adapter — available verdict', () => {
  it('produces a non-empty, finite-length string for an available verdict', async () => {
    const adapter = createMockExplanationAdapter();
    const verdict = checkAvailability(t(12), t(13), NOW, false, freshBookings());
    const result = await getExplanation(req(verdict, t(12), t(13)), adapter);
    expect(result.kind).toBe('ok');
    if (result.kind === 'ok') {
      expect(result.text.length).toBeGreaterThan(0);
      expect(result.text.length).toBeLessThan(600);
      expect(result.source).toBe('mock');
      expect(result.text).toContain('Room A-101');
      expect(result.text).toContain('free');
    }
  });
});

describe('E02 Mock adapter — unavailable verdict', () => {
  it('paraphrases the deterministic reasons', async () => {
    const adapter = createMockExplanationAdapter();
    const verdict = checkAvailability(t(10, 30), t(11, 30), NOW, false, freshBookings());
    const result = await getExplanation(req(verdict, t(10, 30), t(11, 30)), adapter);
    expect(result.kind).toBe('ok');
    if (result.kind === 'ok') {
      expect(result.text).toContain('not available');
      expect(result.text).toContain('Overlaps');
    }
  });
});

describe('E03 Guard — input validation', () => {
  it('rejects a missing verdict object', async () => {
    const adapter = createMockExplanationAdapter();
    const result = await getExplanation(
      { verdict: null as unknown as ReturnType<typeof checkAvailability>, start: t(12), end: t(13), now: NOW, roomName: 'Room A-101' },
      adapter,
    );
    expect(result.kind).toBe('skipped');
  });

  it('rejects a malformed verdict (available not boolean)', async () => {
    const adapter = createMockExplanationAdapter();
    const result = await getExplanation(
      {
        verdict: { available: 'yes', reasons: [] } as unknown as ReturnType<typeof checkAvailability>,
        start: t(12),
        end: t(13),
        now: NOW,
        roomName: 'Room A-101',
      },
      adapter,
    );
    expect(result.kind).toBe('skipped');
  });

  it('rejects non-finite start/end/now', async () => {
    const adapter = createMockExplanationAdapter();
    const verdict = checkAvailability(t(12), t(13), NOW, false, freshBookings());
    const result = await getExplanation(
      { verdict, start: NaN, end: t(13), now: NOW, roomName: 'Room A-101' },
      adapter,
    );
    expect(result.kind).toBe('skipped');
  });

  it('rejects an empty room name', async () => {
    const adapter = createMockExplanationAdapter();
    const verdict = checkAvailability(t(12), t(13), NOW, false, freshBookings());
    const result = await getExplanation(
      { verdict, start: t(12), end: t(13), now: NOW, roomName: '  ' },
      adapter,
    );
    expect(result.kind).toBe('skipped');
  });
});

describe('E04 Guard — output validation', () => {
  it('rejects an empty string from the adapter', async () => {
    const emptyAdapter: ExplanationAdapter = { async explain() { return '   '; } };
    const verdict = checkAvailability(t(12), t(13), NOW, false, freshBookings());
    const result = await getExplanation(req(verdict, t(12), t(13)), emptyAdapter);
    expect(result.kind).toBe('error');
    if (result.kind === 'error') {
      expect(result.text).toContain('authoritative');
    }
  });

  it('rejects an over-length string from the adapter', async () => {
    const longAdapter: ExplanationAdapter = { async explain() { return 'x'.repeat(601); } };
    const verdict = checkAvailability(t(12), t(13), NOW, false, freshBookings());
    const result = await getExplanation(req(verdict, t(12), t(13)), longAdapter);
    expect(result.kind).toBe('error');
  });

  it('rejects a non-string return from the adapter', async () => {
    const badAdapter: ExplanationAdapter = { async explain() { return 42 as unknown as string; } };
    const verdict = checkAvailability(t(12), t(13), NOW, false, freshBookings());
    const result = await getExplanation(req(verdict, t(12), t(13)), badAdapter);
    expect(result.kind).toBe('error');
  });
});

describe('E05 Guard — failure handling', () => {
  it('returns an error result when the adapter throws', async () => {
    const throwingAdapter: ExplanationAdapter = { async explain() { throw new Error('network down'); } };
    const verdict = checkAvailability(t(12), t(13), NOW, false, freshBookings());
    const result = await getExplanation(req(verdict, t(12), t(13)), throwingAdapter);
    expect(result.kind).toBe('error');
    if (result.kind === 'error') {
      expect(result.text).toContain('authoritative');
    }
  });
});

describe('E06 Deterministic checker stays authoritative', () => {
  it('the explanation never changes the verdict.available value', async () => {
    const adapter = createMockExplanationAdapter();
    const verdict = checkAvailability(t(10, 30), t(11, 30), NOW, false, freshBookings());
    expect(verdict.available).toBe(false);
    const result = await getExplanation(req(verdict, t(10, 30), t(11, 30)), adapter);
    expect(result.kind).toBe('ok');
    expect(verdict.available).toBe(false);
  });

  it('the explanation never changes the verdict.reasons array', async () => {
    const adapter = createMockExplanationAdapter();
    const verdict = checkAvailability(t(10, 30), t(11, 30), NOW, false, freshBookings());
    const before = structuredClone(verdict.reasons);
    await getExplanation(req(verdict, t(10, 30), t(11, 30)), adapter);
    expect(verdict.reasons).toEqual(before);
  });
});
