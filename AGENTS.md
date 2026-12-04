# AGENTS.md
## Project
Smart Campus room availability checker. One room, fictional bookings, fixed current time.
The app only decides whether a requested time slot is available. Started from the repaired Practice #08 version.
## Constraints (acceptance criteria - must be preserved)
- AC1: reject start >= end and requests in the past.
- AC2: reject durations longer than 120 minutes.
- AC3: reject a blocked room.
- AC4: reject overlaps; allow bookings that only touch at endpoints.
- AC5: never mutate booking fixture data.
- AC6: keep clear feedback messages on desktop and mobile.
## Forbidden scope changes
- No backend, database, login or saved booking creation.
- Do not redesign the UI, rename visible labels or change feedback texts.
- Do not add Singleton, Factory or class hierarchies without a concrete need.
- Do not weaken, skip or delete existing test assertions.
- No external deployments: do not deploy, host, publish, or push the app to any remote environment; this is a local-only project.
## Engineering rules
- Prefer pure functions and minimal changes.
- Use at most 2 patterns, each with a written justification (problem -> pattern -> benefit).
- Keep booking rules separate from UI and fixture data.
- Adapter only if fixtures really have inconsistent shapes; Strategy only if there are two real policies.
## Commands
- Install: npm install
- Dev preview: npm run dev
- Tests: npm test
- Typecheck: npm run typecheck
- Build: npm run build
- Lint: npm run lint
(Update this section if the actual scripts in package.json differ.)
## Verification
- Run existing tests before and after changes; all tests must pass before proposing acceptance. Add focused regression tests.
- Check the page at desktop and narrow/mobile width.
- Report: changed files, rationale, exact test command, output and pass/fail counts.
