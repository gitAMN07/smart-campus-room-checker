import type { AvailabilityResult, ReasonCode } from './availability';

export type ExplanationRequest = {
  verdict: AvailabilityResult;
  start: number;
  end: number;
  now: number;
  roomName: string;
};

export type ExplanationResult =
  | { kind: 'ok'; text: string; source: 'mock' }
  | { kind: 'skipped'; text: string }
  | { kind: 'error'; text: string };

export interface ExplanationAdapter {
  explain(request: ExplanationRequest): Promise<string>;
}

const MAX_TEXT_LEN = 600;
export const EXPLANATION_TIMEOUT_MS = 3000;

// Task #04 - system instruction for a real LLM adapter (the mock does not need it).
export const SYSTEM_PROMPT = `You explain room-availability results to students.
Use ONLY the facts in the JSON context. The field "available" is final: never change, question or contradict it.
Write 1-2 short, respectful sentences in plain English.
Explain each item in "reasonCodes" using the matching text in "reasons"; mention a conflicting time only if it is in the context.
Do not invent rooms, times, people, rules or alternatives.
If the context is incomplete, reply exactly: "No explanation is available for this result."`;

export type PromptContext = {
  available: boolean;
  reasonCodes: ReasonCode[];
  reasons: string[];
  requestedWindow: string;
  now: string;
  roomName: string;
};

/** Task #04 - deterministic result and reason codes as structured context. */
export function buildPromptContext(request: ExplanationRequest): PromptContext {
  return {
    available: request.verdict.available,
    reasonCodes: [...request.verdict.codes],
    reasons: [...request.verdict.reasons],
    requestedWindow: `${toHHMM(request.start)}-${toHHMM(request.end)}`,
    now: toHHMM(request.now),
    roomName: request.roomName,
  };
}

function isString(v: unknown): v is string {
  return typeof v === 'string';
}

function isValidOutput(text: unknown): text is string {
  return isString(text) && text.trim().length > 0 && text.length <= MAX_TEXT_LEN;
}

function validateRequest(request: ExplanationRequest): string | null {
  if (request === null || typeof request !== 'object') {
    return 'Explanation request is required.';
  }
  if (!request.verdict || typeof request.verdict !== 'object') {
    return 'A deterministic verdict is required.';
  }
  if (typeof request.verdict.available !== 'boolean' || !Array.isArray(request.verdict.reasons)) {
    return 'The deterministic verdict is malformed.';
  }
  if (!Number.isFinite(request.start) || !Number.isFinite(request.end) || !Number.isFinite(request.now)) {
    return 'Start, end and now must be finite numbers.';
  }
  if (typeof request.roomName !== 'string' || request.roomName.trim().length === 0) {
    return 'A room name is required.';
  }
  return null;
}

function toHHMM(min: number): string {
  const clamped = Math.max(0, Math.min(1440, Math.round(min)));
  const h = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

class MockExplanationAdapter implements ExplanationAdapter {
  async explain(request: ExplanationRequest): Promise<string> {
    const { verdict, start, end, roomName } = request;
    const window = `${toHHMM(start)}–${toHHMM(end)}`;

    if (verdict.available) {
      return `${roomName} is free for ${window}. The requested start is in the future, the duration is within the 120-minute cap, and there are no overlaps with existing bookings. No booking has been created — this is advisory only.`;
    }

    const count = verdict.reasons.length;
    const lead = `${roomName} is not available for ${window}. `;
    const detail =
      count === 1
        ? `The checker reported one issue: ${verdict.reasons[0]}`
        : `The checker reported ${count} issues: ${verdict.reasons.join(' ')}`;
    return `${lead}${detail}. This explanation paraphrases the deterministic result and is advisory only.`;
  }
}

export function createMockExplanationAdapter(): ExplanationAdapter {
  return new MockExplanationAdapter();
}

export async function getExplanation(
  request: ExplanationRequest,
  adapter: ExplanationAdapter,
  timeoutMs: number = EXPLANATION_TIMEOUT_MS,
): Promise<ExplanationResult> {
  const validationError = validateRequest(request);
  if (validationError) {
    return { kind: 'skipped', text: validationError };
  }

  // FIX F-2: an adapter that never answers must not leave the UI waiting forever.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
  });

  try {
    const raw = await Promise.race([adapter.explain(request), timeout]);
    if (!isValidOutput(raw)) {
      return {
        kind: 'error',
        text: 'The explanation service returned an unexpected response. The availability verdict above remains authoritative.',
      };
    }
    return { kind: 'ok', text: raw.trim(), source: 'mock' };
  } catch {
    return {
      kind: 'error',
      text: 'The explanation service could not be reached. The availability verdict above remains authoritative.',
    };
  } finally {
    clearTimeout(timer);
  }
}