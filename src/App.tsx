import { useMemo, useState } from 'react';
import {
  DoorOpen,
  Clock,
  CheckCircle2,
  XCircle,
  CalendarDays,
  Lock,
  Info,
  AlertTriangle,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { checkAvailability, MAX_DURATION, type AvailabilityResult, type Booking } from './availability';
import { getExplanation, createMockExplanationAdapter, type ExplanationResult } from './explanation';

const ROOM = {
  id: 'A-101',
  name: 'Room A-101',
  building: 'Arts & Sciences Building',
  floor: 'Floor 1',
  capacity: 24,
  type: 'Lecture Hall',
};

const EXISTING_BOOKINGS: Booking[] = [
  {
    id: 'b1',
    title: 'Intro to Algorithms',
    organizer: 'Prof. Lin',
    start: 600, // 10:00
    end: 660, // 11:00
  },
];

function toMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mm = Number(m[2]);
  if (h < 0 || h > 23 || mm < 0 || mm > 59) return null;
  return h * 60 + mm;
}

function toHHMM(min: number): string {
  const h = Math.floor(min / 60);
  const mm = min % 60;
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

type Verdict = AvailabilityResult & { warnings: string[] };

export default function App() {
  const [startStr, setStartStr] = useState('11:00');
  const [endStr, setEndStr] = useState('12:00');
  const [nowStr, setNowStr] = useState('09:00');
  const [blocked, setBlocked] = useState(false);

  const now = useMemo(() => toMinutes(nowStr) ?? 540, [nowStr]);
  const start = useMemo(() => toMinutes(startStr), [startStr]);
  const end = useMemo(() => toMinutes(endStr), [endStr]);

  const verdict = useMemo<Verdict | null>(() => {
    if (start === null || end === null) {
      return {
        available: false,
        warnings: [],
        reasons: ['Enter valid times in HH:MM format (e.g. 09:30).'],
        codes: ['INVALID_FORMAT'],
      };
    }
    const result = checkAvailability(start, end, now, blocked, EXISTING_BOOKINGS);
    return {
      ...result,
      warnings: result.available ? ['This is a check only — no booking is created or confirmed.'] : [],
    };
  }, [start, end, now, blocked]);

  const duration = start !== null && end !== null && end > start ? end - start : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 antialiased">
      <div className="mx-auto max-w-3xl px-4 py-8 sm:py-12">
        {/* Header */}
        <header className="mb-8">
          <div className="flex items-center gap-2 text-sm font-medium text-emerald-600">
            <DoorOpen className="h-4 w-4" />
            <span>Smart Campus</span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Room Availability Checker
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Check whether a room is free for a requested time window. No booking is created.
          </p>
        </header>

        {/* Room card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-slate-900">{ROOM.name}</h2>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    blocked
                      ? 'bg-rose-50 text-rose-600 ring-1 ring-rose-200'
                      : 'bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200'
                  }`}
                >
                  {blocked ? <Lock className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                  {blocked ? 'Blocked' : 'Open'}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-500">
                {ROOM.building} · {ROOM.floor} · {ROOM.type} · seats {ROOM.capacity}
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600 ring-1 ring-slate-200">
              <Clock className="h-4 w-4 text-slate-400" />
              <span>
                Now: <span className="font-semibold text-slate-800">{toHHMM(now)}</span>
              </span>
            </div>
          </div>

          {/* Existing bookings */}
          <div className="mt-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              <CalendarDays className="h-3.5 w-3.5" />
              Existing bookings today
            </div>
            <ul className="mt-2 space-y-2">
              {EXISTING_BOOKINGS.map((b) => (
                <li
                  key={b.id}
                  className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-800">{b.title}</p>
                    <p className="text-xs text-slate-500">Organized by {b.organizer}</p>
                  </div>
                  <div className="text-sm font-semibold tabular-nums text-slate-700">
                    {toHHMM(b.start)}–{toHHMM(b.end)}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Request form */}
        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <h3 className="text-base font-semibold text-slate-900">Check a time window</h3>
          <p className="mt-1 text-sm text-slate-500">
            Times use a 24-hour clock. The request must start strictly after “now” and last up to 120 minutes.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TimeField label="Start" value={startStr} onChange={setStartStr} />
            <TimeField label="End" value={endStr} onChange={setEndStr} />
            <TimeField label="Now" value={nowStr} onChange={setNowStr} />
          </div>

          <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
            <input
              type="checkbox"
              checked={blocked}
              onChange={(e) => setBlocked(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500"
            />
            <span className="flex items-center gap-2 text-sm text-slate-700">
              <Lock className="h-4 w-4 text-slate-400" />
              Room blocked (maintenance / hold)
            </span>
          </label>

          {duration !== null && (
            <p className="mt-3 text-xs text-slate-500">
              Requested duration: <span className="font-semibold text-slate-700">{duration} min</span>
              {duration <= MAX_DURATION ? ' · within the 120-minute limit' : ' · exceeds the 120-minute limit'}
            </p>
          )}
        </section>

        {/* Result */}
        {/* FIX F-1: a new key on every input change remounts the panel, so an old explanation is never shown next to a new verdict. */}
        {verdict && (
          <ResultPanel
            key={`${startStr}|${endStr}|${nowStr}|${blocked}`}
            verdict={verdict}
            start={start}
            end={end}
            now={now}
          />
        )}
      </div>
    </div>
  );
}

function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</span>
      <input
        type="time"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
      />
    </label>
  );
}

function ResultPanel({
  verdict,
  start,
  end,
  now,
}: {
  verdict: Verdict;
  start: number | null;
  end: number | null;
  now: number;
}) {
  const { available, reasons, warnings } = verdict;
  const rangeLabel =
    start !== null && end !== null
      ? `${toHHMM(start)}–${toHHMM(end)}`
      : 'Invalid time';

  const [explanation, setExplanation] = useState<ExplanationResult | null>(null);
  const [loadingExpl, setLoadingExpl] = useState(false);
  const mockAdapter = useMemo(() => createMockExplanationAdapter(), []);

  const requestExplanation = async () => {
    if (start === null || end === null) return;
    setLoadingExpl(true);
    setExplanation(null);
    try {
      const result = await getExplanation(
        { verdict, start, end, now, roomName: 'Room A-101' },
        mockAdapter,
      );
      setExplanation(result);
    } finally {
      setLoadingExpl(false);
    }
  };

  return (
    <section
      className={`mt-6 overflow-hidden rounded-2xl border shadow-sm transition-colors ${
        available
          ? 'border-emerald-200 bg-emerald-50/70'
          : 'border-rose-200 bg-rose-50/70'
      }`}
    >
      <div
        className={`flex items-start gap-3 px-5 py-4 sm:px-6 ${
          available ? 'bg-emerald-100/60' : 'bg-rose-100/60'
        }`}
      >
        {available ? (
          <CheckCircle2 className="mt-0.5 h-6 w-6 flex-shrink-0 text-emerald-600" />
        ) : (
          <XCircle className="mt-0.5 h-6 w-6 flex-shrink-0 text-rose-600" />
        )}
        <div>
          <p
            className={`text-lg font-bold ${
              available ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {available ? 'Available' : 'Unavailable'}
          </p>
          <p className="text-sm text-slate-700">
            Room A-101 for <span className="font-semibold">{rangeLabel}</span>
          </p>
        </div>
      </div>

      <div className="space-y-3 px-5 py-4 sm:px-6">
        {!available && reasons.length > 0 && (
          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-rose-600">
              <AlertTriangle className="h-3.5 w-3.5" />
              Why it was rejected
            </p>
            <ul className="mt-2 space-y-1.5">
              {reasons.map((r, i) => (
                <li key={i} className="flex gap-2 text-sm text-slate-700">
                  <span className="mt-2 h-1 w-1 flex-shrink-0 rounded-full bg-rose-500" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {available && (
          <div className="flex items-start gap-2 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-600" />
            <span>
              The room is free during this window, the duration is within 120 minutes, and it does not
              overlap the existing 10:00–11:00 booking.
            </span>
          </div>
        )}

        {warnings.length > 0 && (
          <div className="flex items-start gap-2 rounded-lg bg-white/70 px-3 py-2 text-xs text-slate-500 ring-1 ring-slate-200">
            <Info className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-slate-400" />
            <span>{warnings.join(' ')}</span>
          </div>
        )}

        {/* Optional AI-style explanation — advisory only, never overrides the verdict above */}
        <div className="pt-1">
          {!explanation && !loadingExpl && (
            <button
              type="button"
              onClick={requestExplanation}
              disabled={start === null || end === null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 shadow-sm transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              Explain this result
            </button>
          )}

          {loadingExpl && (
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />
              Generating explanation…
            </div>
          )}

          {explanation && !loadingExpl && (
            <div className="rounded-lg border border-slate-200 bg-white/80 px-3 py-2.5">
              <div className="flex items-start justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                  {explanation.kind === 'ok'
                    ? 'Explanation (advisory)'
                    : explanation.kind === 'skipped'
                      ? 'Explanation skipped'
                      : 'Explanation unavailable'}
                </p>
                <button
                  type="button"
                  onClick={() => setExplanation(null)}
                  className="text-xs text-slate-400 hover:text-slate-600"
                >
                  Dismiss
                </button>
              </div>
              <p className="mt-1.5 text-sm text-slate-700">{explanation.text}</p>
              {explanation.kind === 'ok' && (
                <p className="mt-1.5 text-xs text-slate-400">
                  Generated by a local mock — the availability verdict above is authoritative.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}