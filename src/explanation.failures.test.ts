// Practice #11 - Task #05: normal and failure cases for the explanation feature.
import { describe, it, expect } from 'vitest';
import { checkAvailability, type Booking } from './availability';
import {
  getExplanation,
  createMockExplanationAdapter,
  type ExplanationAdapter,
  type ExplanationRequest,
} from './explanation';

const BOOKINGS: readonly Booking[] = Object.freeze([
  Object.freeze({ id: 'b1', title: 'Intro to Algorithms', organizer: 'Prof. Lin', start: 600, end: 660 }),
]);
const NOW = 540; // 09:00
const t = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
const mock = createMockExplanationAdapter();

function request(start: string, end: string, blocked = false, bookings: readonly Booking[] = BOOKINGS): ExplanationRequest {
  const verdict = checkAvailability(t(start), t(end), NOW, blocked, bookings);
  return { verdict, start: t(start), end: t(end), now: NOW, roomName: 'Room A-101' };
}

describe('Normal cases', () => {
  it('TC01 available 11:00-12:00', async () => {
    const req = request('11:00', '12:00');
    const res = await getExplanation(req, mock);
    expect(req.verdict.available).toBe(true);
    expect(res.kind).toBe('ok');
    expect(res.text).toContain('is free');
  });
  it('TC02 overlap 10:30-11:30 with 10:00-11:00', async () => {
    const req = request('10:30', '11:30');
    const res = await getExplanation(req, mock);
    expect(req.verdict.available).toBe(false);
    expect(res.text).toContain('not available');
    expect(res.text).toContain('Intro to Algorithms');
  });
  it('TC03 touching endpoint 09:30-10:00 is available', async () => {
    expect(request('09:30', '10:00').verdict.available).toBe(true);
  });
  it('TC04 blocked room', async () => {
    const res = await getExplanation(request('15:00', '16:00', true), mock);
    expect(res.text).toContain('blocked');
  });
  it('TC05 invalid time 12:00-11:00', async () => {
    const res = await getExplanation(request('12:00', '11:00'), mock);
    expect(res.text).toContain('out of range');
  });
  it('TC06 past time 08:00-08:30 (now 09:00)', async () => {
    const res = await getExplanation(request('08:00', '08:30'), mock);
    expect(res.text).toContain('not in the future');
  });
  it('TC07 too long 12:00-14:30', async () => {
    const res = await getExplanation(request('12:00', '14:30'), mock);
    expect(res.text).toContain('exceeds the 120-minute maximum');
  });
});

describe('Failure cases', () => {
  it('TC08 empty input (no start/end) is skipped, adapter not called', async () => {
    let called = false;
    const spy: ExplanationAdapter = { explain: async () => { called = true; return 'x'; } };
    const res = await getExplanation({ ...request('11:00', '12:00'), start: NaN, end: NaN }, spy);
    expect(res.kind).toBe('skipped');
    expect(called).toBe(false);
  });
  it('TC09 long input (40 conflicting bookings) is handled without crash', async () => {
    const many: Booking[] = Array.from({ length: 40 }, (_, i) => ({
      id: `m${i}`, title: `Fictional session ${i}`, organizer: 'Demo', start: 690, end: 720,
    }));
    const req = request('11:00', '12:00', false, many);
    const res = await getExplanation(req, mock);
    expect(['ok', 'error']).toContain(res.kind);
    expect(res.text.length).toBeLessThanOrEqual(600);
    expect(req.verdict.available).toBe(false);
  });
  it('TC10 timeout: adapter that never answers -> error within 3.5 s', async () => {
    const hang: ExplanationAdapter = { explain: () => new Promise<string>(() => {}) };
    const t0 = Date.now();
    const res = await getExplanation(request('11:00', '12:00'), hang);
    expect(Date.now() - t0).toBeLessThan(3500);
    expect(res.kind).toBe('error');
  }, 5000);
  it('TC11 simulated API failure (503) -> error, verdict stays authoritative', async () => {
    const fail: ExplanationAdapter = { explain: async () => { throw new Error('503 Service Unavailable'); } };
    const res = await getExplanation(request('11:00', '12:00'), fail);
    expect(res.kind).toBe('error');
    expect(res.text).toContain('remains authoritative');
  });
  it('TC12 no adapter can change the deterministic verdict', async () => {
    const adapters: ExplanationAdapter[] = [
      mock,
      { explain: async () => { throw new Error('x'); } },
      { explain: async () => 'Good news, the room is available!' },
    ];
    for (const a of adapters) {
      for (const [s, e] of [['11:00', '12:00'], ['10:30', '11:30']]) {
        const req = request(s, e);
        const before = structuredClone(req.verdict);
        await getExplanation(req, a);
        expect(req.verdict).toEqual(before);
      }
    }
  });
});

describe('Prompt context (Task #04)', () => {
  it('TC13 context carries the deterministic result and reason codes', async () => {
    const { buildPromptContext } = await import('./explanation');
    const ctx = buildPromptContext(request('10:30', '11:30', true));
    expect(ctx.available).toBe(false);
    expect(ctx.reasonCodes).toEqual(['ROOM_BLOCKED', 'OVERLAP']);
    expect(ctx.requestedWindow).toBe('10:30-11:30');
  });
});