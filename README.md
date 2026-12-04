# Smart Campus Room Availability Checker

React + TypeScript (Vite) prototype. Checks if Room A-101 can be booked (fictional data only).

## Setup
```
npm install
npm run dev      # open the local URL
```

## Tests
```
npm test         # vitest
npm run typecheck
npm run lint
```

## Rules (AC1-AC6)
Start after NOW (09:00), duration 1-120 min, no overlap (touching ends allowed), blocked room unavailable, bookings never change, invalid input gets a clear message.