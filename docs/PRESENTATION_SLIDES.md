# Final Project Presentation Slides (`TSK-606`)
## Smart Public Bus E-Ticketing & Passenger Counting System

**Course:** CSE 3200 — System Development Project (RUET, CSE)  
**Team:** Md Asif Sarker (`2203131`) & Wahid Galib (`2203121`)

---

## Slide 1: Title & Team
- **Project:** Smart Public Bus E-Ticketing & Passenger Counting System
- **Course:** CSE 3200 — System Development Project
- **Institution:** Rajshahi University of Engineering & Technology (RUET)
- **Team Members:**
  - **Md Asif Sarker (`2203131`)** — Lead Builder & System Architect
  - **Wahid Galib (`2203121`)** — Quality Auditor, Reviewer & Co-Developer

---

## Slide 2: Problem Statement (Stage 0)
- **Manual Paper Tickets & Cash Issues on Local Buses:**
  - Loose-change disputes and slow boarding inside crowded buses.
  - **15–25% revenue leakage** due to unrecorded trips and ticket reuse.
  - **Blind scheduling:** Commuters and operators have no live bus crowd data.
- **Goal:** A mobile-first software system to digitize ticketing, track live passenger occupancy, and audit trip revenue without expensive hardware.

---

## Slide 3: Literature Review (Stage 1)
| Platform | Target Market | Advance Seat Booking | Sub-Second Local Tap | Live Crowd Level |
| :--- | :--- | :--- | :--- | :--- |
| *bdtickets* | Intercity coaches | Yes (Required) | No | No |
| *Shohoz* | Intercity / Rail | Yes (Required) | No | No |
| *Akota Transport* | Intercity coaches | Yes | No | No |
| **Our System** | **Local intra-city buses** | **No (Tap & Go)** | **Yes (< 1.5s / < 200ms offline)** | **Yes (Green / Yellow / Red)** |

---

## Slide 4: System Architecture (`DES-01`)
- **Mobile Client (`client/` — React Native / Expo):**
  - Conductor Portal (Login, Shift Binding, Distance Fare, QR Ticket, Offline Queue).
  - Commuter Portal (Live Route & Bus Crowd Badges).
- **Backend API (`server/` — Node.js + Express.js):**
  - JWT Auth, Zod Validation & Sanitization, HMAC-SHA256 Ticket Signing, Idempotent Sync.
- **Database (MongoDB):**
  - `Users`, `Buses`, `Routes`, `Fares` (versioned), `Trips`, `Tickets`, `PassengerCounts`.
- **Sensor Simulator (`simulation/` — Node.js):**
  - Emulates front/rear door `BOARDING` & `ALIGHTING` events (`POST /api/sensors/event`).

---

## Slide 5: Key Engineering Highlights
1. **Offline-First Resilience (`FR-05`, `FR-06`, `NFR-02`):**
   - Tickets issued offline are saved to `AsyncStorage` in `< 200ms` with `OFFLINE_<ts>_<counter>` IDs.
   - Reconnection sync uses MongoDB `$setOnInsert` upserts by `ticketUuid` — duplicate retries never double-count revenue.
2. **Concurrency & Data Safety (`TSK-303`, `SEC-01`):**
   - Partial unique index blocks two active shifts on the same bus.
   - Atomic occupancy update clamps passenger count to `>= 0` and flags sensor anomalies.
   - Zod schema validation + NoSQL operator (`$`, `.`) stripping on all inputs.
3. **Ergonomic Mobile UI (`NFR-04`, `TSK-604`):**
   - `>= 48px` touch targets, WCAG AA contrast tokens, reduced-motion support, and `React.memo`.

---

## Slide 6: Testing & Traceability (`TSK-601`, `TSK-602`, `TSK-506`)
- **Automated Test Suite (`npm test` in `server/`):**
  - `thinSlice.test.js` — Auth, fare math, HMAC tamper detection, end-to-end trip lifecycle.
  - `sprint5.test.js` — Sensor boundaries, negative count guard, 10-ticket offline sync duplicate-retry stress test, revenue leakage audit (`Delta = N_counted - N_ticketed`).
  - `boundaryAndEquivalence.test.js` — Equivalence Partitioning & Boundary Value Analysis.
  - **Result:** **3/3 test suites passed (21/21 tests passed)**.
- **Full Traceability:** Every `FR-01`–`FR-12` and `NFR-01`–`NFR-06` is mapped in `docs/RTM.md`.

---

## Slide 7: Live Demo Flow & Conclusion
- **Demo Walkthrough (`docs/DEMO_AND_UAT_GUIDE.md`):**
  1. Run `npm test` (21/21 passing) & start Express server.
  2. Conductor logs in (`conductor1` / `1234`), starts shift on Route `R-04`.
  3. Issues regular/student ticket -> displays HMAC-signed QR receipt.
  4. Disconnects network -> issues offline ticket -> reconnects -> syncs cleanly.
  5. Runs `simulation/sensorSimulator.js` -> Commuter View updates crowd badge (`Green` -> `Yellow` -> `Red`).
- **Thank You! Questions?**
