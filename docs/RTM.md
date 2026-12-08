# Requirement Traceability Matrix (RTM)
## Smart Public Bus E-Ticketing & Passenger Counting System

**Course:** CSE 3200 — System Development Project  
**Task Reference:** `TSK-602` (`RTM-01`)  
**Maintained By:** Wahid Galib (`2203121`)  
**Co-Developer:** Md Asif Sarker (`2203131`)  

---

## 1. Functional Requirements Traceability (`FR-01` to `FR-12`)

| Req ID | Requirement Title | SRS / Design Ref | Implementation Files | Test Suite / Case | Commit Ref | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `FR-01` | Conductor Authentication & Shift Binding | `SRS.md §3.1`, `SYSTEM_DESIGN.md §1` | `server/src/routes/auth.js`, `trips.js`, `client/src/screens/LoginScreen.js` | `thinSlice.test.js` (`VAL-01`) | `b5b5529` | 🟢 Implemented & Tested |
| `FR-02` | Distance-Based Fare Calculation | `SRS.md §3.1`, `SYSTEM_DESIGN.md §2` | `server/src/utils/fareCalculator.js`, `routes/fares.js`, `TicketingScreen.js` | `thinSlice.test.js`, `boundaryAndEquivalence.test.js` (`EP-01`, `BVA-01`) | `b5b5529`, `0c99fca` | 🟢 Implemented & Tested |
| `FR-03` | Instant Digital Ticket Issuance & QR | `SRS.md §3.1`, `SYSTEM_DESIGN.md §4.1` | `server/src/routes/tickets.js`, `utils/crypto.js`, `TicketReceiptScreen.js` | `thinSlice.test.js` (`FR-03`, `VAL-01`) | `b5b5529`, `0c99fca` | 🟢 Implemented & Tested |
| `FR-04` | On-Board Ticket Verification | `SRS.md §3.1`, `SYSTEM_DESIGN.md §4.4` | `server/src/routes/tickets.js` (`POST /verify`), `utils/crypto.js` | `thinSlice.test.js` (`VAL-01`) | `b5b5529` | 🟢 Backend Tested *(Mobile scanner optional)* |
| `FR-05` | Mobile Offline Ticket Caching | `SRS.md §3.1`, `SYSTEM_DESIGN.md §4.2` | `client/src/services/offlineQueue.js`, `utils/offlineFare.js`, `TicketingScreen.js` | Verified offline queue & local fare logic | `457cf15` | 🟢 Implemented & Audited (`TSK-504`) |
| `FR-06` | Background Sync & Reconciliation | `SRS.md §3.1`, `SYSTEM_DESIGN.md §4.2` | `server/src/routes/tickets.js` (`POST /sync`), `client/src/services/offlineQueue.js` | `sprint5.test.js` (`TST-03`), `boundaryAndEquivalence.test.js` (`BVA-03`) | `6eb34fe`, `457cf15` | 🟢 Implemented & Tested |
| `FR-07` | Simulated Passenger Counter Ingestion | `SRS.md §3.1`, `SYSTEM_DESIGN.md §4.3` | `simulation/sensorSimulator.js`, `server/src/routes/sensors.js`, `models/PassengerCount.js` | `sprint5.test.js` (`FR-07`) | `6eb34fe` | 🟢 Implemented & Tested |
| `FR-08` | Real-Time Bus Occupancy & Capacity | `SRS.md §3.1`, `SYSTEM_DESIGN.md §2.2` | `server/src/utils/occupancy.js`, `server/src/routes/sensors.js` (`GET /occupancy`) | `sprint5.test.js` (`FR-08`), `boundaryAndEquivalence.test.js` (`BVA-02`) | `6eb34fe` | 🟢 Implemented & Tested |
| `FR-09` | Commuter Live Route & Crowd View | `SRS.md §3.1`, `SYSTEM_DESIGN.md §1` | `server/src/routes/sensors.js` (`GET /occupancy`), `routes.js`, `CommuterScreen.js` | `sprint5.test.js` (`FR-08 / FR-09`) | `6eb34fe`, `457cf15` | 🟢 Implemented & Audited (`TSK-503`) |
| `FR-10` | Conductor Shift Summary & Settlement | `SRS.md §3.1`, `SYSTEM_DESIGN.md §1.2` | `server/src/routes/trips.js` (`POST /:tripId/end`), `TicketingScreen.js`, `ShiftHistoryScreen.js` | `thinSlice.test.js` (`VAL-01`) | `b5b5529`, `0c99fca` | 🟢 Implemented & Tested |
| `FR-11` | Fleet Operator Revenue Leakage Audit | `SRS.md §3.1`, `SYSTEM_DESIGN.md §1.2` | `server/src/routes/reports.js` (`GET /api/reports/audit`), `ShiftHistoryScreen.js` | `sprint5.test.js` (`FR-11`) | `6eb34fe` | 🟢 Implemented & Tested |
| `FR-12` | Interactive Simulation Controller | `SRS.md §3.1`, `SYSTEM_DESIGN.md §1.2` | `simulation/sensorSimulator.js` (CLI `--rush` & stop generator) | `sprint5.test.js` (`FR-07`) | `6eb34fe` | 🟢 CLI Simulator Ready |

---

## 2. Non-Functional Requirements Traceability (`NFR-01` to `NFR-06`)

| Req ID | Requirement Title | Implementation / Verification Mechanism | Test / Audit Reference | Status |
| :--- | :--- | :--- | :--- | :--- |
| `NFR-01` | Performance & Latency | MongoDB indexes (`Fare`, `Trip`, `Ticket`, `PassengerCount`), `React.memo` on `StopChip` | `SYSTEM_DESIGN.md §3.2`, `0c99fca` | 🟢 Designed & Audited |
| `NFR-02` | Offline Fault Tolerance & Idempotency | `ticketUuid` unique index + `$setOnInsert` upsert in `POST /api/tickets/sync` + `AsyncStorage` queue | `sprint5.test.js` (`TST-03`), `offlineQueue.js` | 🟢 Implemented & Verified |
| `NFR-03` | Security & Data Integrity | JWT (`auth.js`), bcrypt, Zod + NoSQL sanitization (`validate.js`), HMAC-SHA256 (`crypto.js`) | `thinSlice.test.js` (`SEC-01`, `FR-03`) | 🟢 Implemented & Tested |
| `NFR-04` | Usability & Physical Ergonomics | `TOUCH_TARGET.minHeight = 48`, `primaryHeight = 56`, WCAG AA `COLORS` (`tokens.js`) | Audited in `TSK-604` (`0c99fca`) | 🟢 Audited |
| `NFR-05` | Maintainability & Code Quality | Modular `client/`, `server/`, `simulation/` + 3 Jest test suites (21 tests passing) | `npm test` (`thinSlice`, `sprint5`, `boundaryAndEquivalence`) | 🟢 Verified |
| `NFR-06` | Portability & Extensibility | Expo SDK 58 managed workflow (`client/app.json`, `client/package.json`) | `client/` configuration | 🟢 Verified |

---

## 3. Test Execution Summary (`TSK-601`)
- Command: `npm test` in `server/` (mocked Mongoose models)
- Result: **3 test suites passed (21/21 tests passed)**:
  - `server/tests/thinSlice.test.js` — 4 passed
  - `server/tests/sprint5.test.js` — 6 passed
  - `server/tests/boundaryAndEquivalence.test.js` — 11 passed
