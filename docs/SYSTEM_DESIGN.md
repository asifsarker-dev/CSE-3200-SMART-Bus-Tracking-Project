# System Design & Technical Blueprint (Sprint 3)
## Smart Public Bus E-Ticketing & Passenger Counting System

**Course:** CSE 3200 — System Development Project  
**Institution:** Rajshahi University of Engineering & Technology (RUET)  
**Department:** Computer Science & Engineering (CSE)  
**Date:** December 2026  
**Version:** 1.0.0  

---

### Project Team & Sprint 3 Tasks

| Member Name | Student ID (Roll) | Role |
| :--- | :--- | :--- |
| **Md Asif Sarker** | `2203131` | Lead Builder & System Architect |
| **Wahid Galib** | `2203121` | Quality Auditor, Reviewer & Co-Developer |

**Sprint 3 Tasks Covered in This Document:**
- `TSK-301` (`DES-01`): Client-Server Architecture (React Native ↔ Express ↔ MongoDB)
- `TSK-302` (`DES-02`): MongoDB Collections Schema (`Users`, `Buses`, `Routes`, `Fares`, `Trips`, `Tickets`, `PassengerCounts`)
- `TSK-303` (`DES-02`): Database Schema Audit (concurrency, indexing, fare rule changes, offline sync safety)
- `TSK-304` (`DES-03`): Sequence Diagrams for ticket issuing, offline sync, and edge cases
- `TSK-305` (`DES-04`): Technology Selection Justification Note

---

## 1. Client-Server Architecture (`TSK-301` / `DES-01`)

### 1.1 High-Level Overview
The system uses a simple 3-tier client-server design plus a standalone sensor simulator:

1. **Mobile App (`client/` — React Native & Expo):**
   - **Conductor Mode:** Lets the conductor log in, start a shift, select stops, issue tickets in 1–2 taps, show QR receipts, and end the shift.
   - **Commuter Mode:** Lets passengers view active buses on a route and see how crowded each bus is.
   - **Offline Storage:** Saves tickets locally in `AsyncStorage` when the mobile internet disconnects, then syncs them later.
2. **Backend Server (`server/` — Node.js & Express.js):**
   - Provides REST API endpoints over JSON.
   - Checks login tokens (JWT), calculates fares, signs QR tickets with HMAC-SHA256, updates passenger counts, and builds shift/audit reports.
3. **Database (MongoDB):**
   - Stores users, buses, routes, fare rules, trips, tickets, and sensor events.
4. **Sensor Simulator (`simulation/` — Node.js):**
   - Sends fake `BOARDING` and `ALIGHTING` door events to the backend so we can test live crowd tracking without physical bus hardware.

```mermaid
flowchart TD
    subgraph Mobile["Mobile App (React Native / Expo)"]
        C_UI["Conductor Screens\n(Shift, Fare, QR Ticket)"]
        P_UI["Commuter Screens\n(Live Route & Crowd Level)"]
        LOCAL[("AsyncStorage\nOffline Ticket Queue")]
        C_UI <--> LOCAL
    end

    subgraph Sim["Simulation Suite (Node.js)"]
        SIM["Sensor Event Generator\n(Boarding & Alighting)"]
    end

    subgraph Server["Backend API (Node.js + Express)"]
        AUTH["Auth & JWT Middleware"]
        FARE["Fare & Ticket Service"]
        SYNC["Offline Sync Service"]
        OCC["Occupancy & Audit Service"]
    end

    subgraph Database["MongoDB Database"]
        DB[("Collections:\nUsers, Buses, Routes, Fares,\nTrips, Tickets, PassengerCounts")]
    end

    C_UI <-->|"HTTPS REST / JSON"| AUTH
    P_UI <-->|"HTTPS REST / JSON"| OCC
    SIM -->|"POST /api/sensors/event"| OCC
    AUTH --> FARE
    AUTH --> SYNC
    FARE <--> DB
    SYNC <--> DB
    OCC <--> DB
```

### 1.2 Core REST API Endpoints

| Endpoint | Method | Purpose | Linked Req |
| :--- | :--- | :--- | :--- |
| `/api/auth/login` | `POST` | Log in conductor or admin and return JWT token | `FR-01`, `NFR-03` |
| `/api/routes` | `GET` | Fetch active routes and ordered bus stops | `FR-02`, `FR-09` |
| `/api/trips/start` | `POST` | Start a new shift bound to a bus and route | `FR-01` |
| `/api/trips/:tripId/end` | `POST` | Close active shift and generate settlement summary | `FR-10` |
| `/api/fares/calculate` | `GET` | Compute fare between two stops with discount rules | `FR-02` |
| `/api/tickets/issue` | `POST` | Issue a signed digital ticket and update trip totals | `FR-03` |
| `/api/tickets/verify` | `POST` | Check ticket signature, trip match, and expiry status | `FR-04` |
| `/api/tickets/sync` | `POST` | Upload a batch of offline tickets without duplicates | `FR-05`, `FR-06` |
| `/api/sensors/event` | `POST` | Record a simulated boarding or alighting event | `FR-07` |
| `/api/buses/occupancy` | `GET` | Return live passenger count and crowd tier for a route | `FR-08`, `FR-09` |
| `/api/reports/audit` | `GET` | Compare sensor counts vs. ticket sales for leakage | `FR-11` |
| `/api/simulation/control` | `POST` | Start, pause, or configure automated sensor streams | `FR-12` |

---

## 2. Database Design & MongoDB Schemas (`TSK-302` / `DES-02`)

### 2.1 Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    USERS ||--o{ TRIPS : "operates"
    BUSES ||--o{ TRIPS : "assigned_to"
    ROUTES ||--o{ TRIPS : "follows"
    ROUTES ||--o{ FARES : "has_pricing"
    FARES ||--o{ TRIPS : "used_by"
    TRIPS ||--o{ TICKETS : "contains"
    TRIPS ||--o{ PASSENGER_COUNTS : "logs"
    BUSES ||--o{ PASSENGER_COUNTS : "reports"

    USERS {
        ObjectId _id PK
        string username UK
        string name
        string passwordHash
        string role
        boolean isActive
    }
    BUSES {
        ObjectId _id PK
        string registrationNumber UK
        int seatingCapacity
        int maxTotalCapacity
        int currentOccupancy
        string crowdTier
        ObjectId activeTripId
    }
    ROUTES {
        ObjectId _id PK
        string routeCode UK
        string routeName
        array stops
        boolean isActive
    }
    FARES {
        ObjectId _id PK
        ObjectId routeId FK
        int version
        number baseFare
        number perKmRate
        boolean isActive
    }
    TRIPS {
        ObjectId _id PK
        ObjectId busId FK
        ObjectId conductorId FK
        ObjectId routeId FK
        ObjectId fareRuleId FK
        string status
        int totalTicketsIssued
        number totalRevenue
    }
    TICKETS {
        ObjectId _id PK
        string ticketUuid UK
        ObjectId tripId FK
        string fromStopId
        string toStopId
        number fareAmount
        int fareVersionUsed
        string qrSignature
        boolean issuedOffline
        string status
    }
    PASSENGER_COUNTS {
        ObjectId _id PK
        ObjectId tripId FK
        ObjectId busId FK
        string stopId
        string eventType
        int countAfterEvent
        date timestamp
    }
```

### 2.2 Collection Specifications

#### 1. `Users`
Stores conductor and fleet manager accounts.
- `_id` (`ObjectId`): Unique user ID.
- `name` (`String`, required): Full name of the staff member.
- `username` (`String`, required, unique): Login ID or phone number.
- `passwordHash` (`String`, required): Bcrypt hash (cost factor ≥ 10, `NFR-03`).
- `role` (`String`, enum: `["conductor", "admin"]`): Controls access rights.
- `isActive` (`Boolean`, default `true`): Allows disabling an account without deleting old trip logs.
- `createdAt` (`Date`): Account creation time.

#### 2. `Buses`
Stores physical bus details and live crowd status.
- `_id` (`ObjectId`): Unique bus ID.
- `registrationNumber` (`String`, required, unique): e.g., `"Rajshahi-Metro-Ba-11-2026"`.
- `seatingCapacity` (`Number`, required): Number of seats (e.g., `40`).
- `maxTotalCapacity` (`Number`, required): Max safe capacity including standing passengers (e.g., `60`).
- `currentOccupancy` (`Number`, default `0`, min `0`): Current number of passengers on board.
- `crowdTier` (`String`, enum: `["SEATS_AVAILABLE", "STANDING_ONLY", "OVERCROWDED"]`): Updated whenever `currentOccupancy` changes (`FR-08`: `<= 75%` seating = `SEATS_AVAILABLE`, `> 75%` seating to `<= 100%` total = `STANDING_ONLY`, `> 100%` total = `OVERCROWDED`).
- `activeTripId` (`ObjectId`, nullable): Points to the active trip, or `null` when idle.

#### 3. `Routes`
Stores bus routes and ordered stops.
- `_id` (`ObjectId`): Unique route ID.
- `routeCode` (`String`, required, unique): Short code such as `"R-04"`.
- `routeName` (`String`, required): Human-readable name (e.g., `"Talaimari - Zero Point - Railgate"`).
- `stops` (`Array` of objects):
  - `stopId` (`String`): Short stop code.
  - `stopName` (`String`): Display name.
  - `order` (`Number`): Stop sequence number (`1, 2, 3...`).
  - `distanceFromStartKm` (`Number`): Cumulative distance from stop 1.
- `isActive` (`Boolean`, default `true`).

#### 4. `Fares`
Stores versioned distance-based fare rules (`FR-02`).
- `_id` (`ObjectId`): Unique fare rule ID.
- `routeId` (`ObjectId`, ref `Routes`): Route this fare rule belongs to.
- `version` (`Number`, required): Incremental version (`1, 2, 3...`).
- `baseFare` (`Number`, required): Starting fare in BDT.
- `perKmRate` (`Number`, required): Extra BDT charged per kilometer.
- `minimumFare` (`Number`, required): Lowest allowed ticket price.
- `studentDiscountRate` (`Number`, default `0.5`): Discount multiplier (e.g., `0.5` for 50% off).
- `seniorDiscountRate` (`Number`, default `0.3`): Discount multiplier for senior citizens.
- `effectiveFrom` (`Date`, required): Start date of this pricing version.
- `effectiveTo` (`Date`, nullable): End date when replaced by a newer rule.
- `isActive` (`Boolean`, default `true`).

#### 5. `Trips`
Represents one conductor shift on one bus (`FR-01`, `FR-10`).
- `_id` (`ObjectId`): Unique trip ID.
- `busId` (`ObjectId`, ref `Buses`, required).
- `conductorId` (`ObjectId`, ref `Users`, required).
- `routeId` (`ObjectId`, ref `Routes`, required).
- `fareRuleId` (`ObjectId`, ref `Fares`, required): Locks the fare version used for this shift.
- `direction` (`String`, enum: `["UP", "DOWN"]`).
- `startTime` (`Date`, required).
- `endTime` (`Date`, nullable).
- `status` (`String`, enum: `["ACTIVE", "CLOSED"]`, default `"ACTIVE"`).
- `totalTicketsIssued` (`Number`, default `0`).
- `totalRevenue` (`Number`, default `0`).
- `totalSensorBoardings` (`Number`, default `0`).
- `totalSensorAlightings` (`Number`, default `0`).

#### 6. `Tickets`
Stores every issued digital ticket (`FR-03`, `FR-04`, `FR-05`, `FR-06`).
- `_id` (`ObjectId`): MongoDB document ID.
- `ticketUuid` (`String`, required, unique): Unique ID generated on server or offline device (`OFFLINE_<deviceId>_<timestamp>_<counter>`).
- `tripId` (`ObjectId`, ref `Trips`, required).
- `busId` (`ObjectId`, ref `Buses`, required).
- `conductorId` (`ObjectId`, ref `Users`, required).
- `fromStopId` (`String`, required).
- `toStopId` (`String`, required).
- `passengerCategory` (`String`, enum: `["REGULAR", "STUDENT", "SENIOR"]`, default `"REGULAR"`).
- `passengerCount` (`Number`, default `1`, min `1`).
- `fareAmount` (`Number`, required): Final BDT price frozen at issue time.
- `fareVersionUsed` (`Number`, required): Snapshot of the fare rule version.
- `qrSignature` (`String`, required): HMAC-SHA256 signature of ticket data.
- `issuedOffline` (`Boolean`, default `false`).
- `issuedAt` (`Date`, required): Time ticket was created on the phone or server.
- `syncedAt` (`Date`, nullable): Time offline ticket reached the server.
- `status` (`String`, enum: `["VALID", "USED", "EXPIRED"]`, default `"VALID"`).

#### 7. `PassengerCounts`
Stores simulated door sensor events (`FR-07`, `FR-08`).
- `_id` (`ObjectId`): Unique log ID.
- `tripId` (`ObjectId`, ref `Trips`, required).
- `busId` (`ObjectId`, ref `Buses`, required).
- `stopId` (`String`, required).
- `eventType` (`String`, enum: `["BOARDING", "ALIGHTING"]`, required).
- `door` (`String`, enum: `["FRONT", "REAR"]`, required).
- `countAfterEvent` (`Number`, required, min `0`).
- `anomalyFlag` (`Boolean`, default `false`): Set to `true` if `ALIGHTING` arrives while count is already `0`.
- `timestamp` (`Date`, required).

---

## 3. Database Schema Audit (`TSK-303` / `DES-02`)

**Auditor:** Wahid Galib (`2203121`)  
This audit checks whether the schema handles real-world problems like simultaneous requests, slow queries, offline duplicates, and mid-week fare changes.

### 3.1 Concurrency Findings & Fixes

| Risk Area | What Can Go Wrong | Required Fix in Implementation |
| :--- | :--- | :--- |
| **Two active shifts on one bus** | Two conductors press "Start Shift" on the same bus at the same second. Both checks pass before either saves. | Add a **partial unique index** on `Trips`: `{ busId: 1 }` with `partialFilterExpression: { status: "ACTIVE" }`. MongoDB rejects the second insert immediately. |
| **Lost sensor counts** | Two passengers board at front and rear doors at the same time. If the server reads `count = 20`, adds `1` in memory, and writes `21`, one count is lost. | Never read-modify-write in JavaScript. Use one atomic `findOneAndUpdate` on `Buses` using an aggregation update that clamps at `0`: `currentOccupancy = max(0, currentOccupancy + delta)`. |
| **Negative passenger count** | A sensor glitches and sends `ALIGHTING` when the bus is empty (`0`). | Clamp `currentOccupancy` to `>= 0` in the atomic update, and set `anomalyFlag: true` on the `PassengerCounts` log (`UC-07`). |
| **Double revenue on retry** | Phone sends offline tickets, server saves them, then Wi-Fi drops before phone gets the "OK" reply. Phone sends the batch again. | Use `ticketUuid` as a unique key. Before adding to `Trips.totalRevenue`, check if `Tickets.updateOne({ ticketUuid }, { $setOnInsert: doc }, { upsert: true })` inserted a **new** record (`upsertedCount === 1`). Only add fare revenue for newly inserted tickets. |

### 3.2 Indexing Plan (For `NFR-01` Query Speed < 500 ms)

| Collection | Index Fields | Index Type | Purpose |
| :--- | :--- | :--- | :--- |
| `Users` | `{ username: 1 }` | Unique | Fast login lookup (`FR-01`) |
| `Buses` | `{ registrationNumber: 1 }` | Unique | Fast bus lookup and duplicate protection |
| `Routes` | `{ routeCode: 1 }` | Unique | Fast route loading on app start |
| `Fares` | `{ routeId: 1, isActive: 1, version: -1 }` | Compound | Quickly load the active fare rule for a route |
| `Trips` | `{ busId: 1 }` *(where `status: "ACTIVE"`)* | Partial Unique | Guarantee only 1 active shift per bus |
| `Trips` | `{ conductorId: 1, startTime: -1 }` | Compound | Fast shift history and settlement view (`FR-10`) |
| `Tickets` | `{ ticketUuid: 1 }` | Unique | Instant QR verify (`FR-04`) and duplicate-safe sync (`FR-06`) |
| `Tickets` | `{ tripId: 1, issuedAt: -1 }` | Compound | Fast shift total and leakage report queries (`FR-11`) |
| `PassengerCounts` | `{ tripId: 1, timestamp: -1 }` | Compound | Fast sensor timeline and audit cross-check |

### 3.3 Fare Rule Changes Audit (`FR-02`, `FR-10`, `FR-11`)
- **Problem:** If an operator changes the `perKmRate` in `Fares` from `2.5 BDT/km` to `3.0 BDT/km`, editing the old `Fares` document directly would break past trip audits and cause disputes with conductors.
- **Audit Rule (Immutable Versioning):**
  1. Never edit `baseFare` or `perKmRate` on an existing `Fares` record.
  2. When prices change, mark the old record `isActive: false` with `effectiveTo: now`, and insert a new record with `version = oldVersion + 1`.
  3. Every active `Trip` keeps a fixed `fareRuleId`, so a bus already mid-trip keeps consistent pricing until the shift ends.
  4. Every `Ticket` saves `fareAmount` and `fareVersionUsed` inside the ticket itself, so historical receipts never change.

---

## 4. Sequence Diagrams & Edge Cases (`TSK-304` / `DES-03`)

**Author:** Wahid Galib (`2203121`)

### 4.1 Online Conductor Tap-to-Issue Flow (`UC-02`, `FR-02`, `FR-03`)
Target response time: **≤ 1.5 seconds** (`NFR-01`).

```mermaid
sequenceDiagram
    actor C as Bus Conductor
    participant App as Mobile App (Expo)
    participant API as Express REST API
    participant DB as MongoDB

    C->>App: Tap destination stop & passenger type
    App->>App: Compute fare preview from cached route/fare table
    C->>App: Tap "Confirm & Issue"
    App->>API: POST /api/tickets/issue (JWT, tripId, fromStop, toStop, category)
    API->>API: Verify JWT & validate request payload
    API->>DB: Verify Trip is ACTIVE and fetch Fare rule
    DB-->>API: Active Trip + Fare Rule
    API->>API: Calculate exact fare & sign payload (HMAC-SHA256)
    API->>DB: Insert Ticket document & increment Trip totals
    DB-->>API: Saved Ticket (ticketUuid, qrSignature)
    API-->>App: 201 Created (Ticket JSON + QR payload)
    App->>C: Show high-contrast QR receipt + vibrate/beep
```

### 4.2 Offline Ticket Caching & Background Sync (`FR-05`, `FR-06`, `NFR-02`)
Target offline receipt time: **≤ 200 ms** (`NFR-01`).

```mermaid
sequenceDiagram
    actor C as Bus Conductor
    participant App as Mobile App (Expo)
    participant Store as AsyncStorage (Local)
    participant API as Express REST API
    participant DB as MongoDB

    Note over C,App: Device loses internet connection
    C->>App: Tap destination & "Confirm & Issue"
    App->>App: Generate local ID (OFFLINE_ts_counter) & local HMAC signature
    App->>Store: Save ticket JSON to pendingSyncQueue
    Store-->>App: Saved safely on device
    App->>C: Show QR receipt with "Offline Pending Sync" badge (< 200 ms)

    Note over App,DB: Internet reconnects later
    App->>Store: Read pendingSyncQueue batch
    App->>API: POST /api/tickets/sync (batch of offline tickets)
    loop For each ticket in batch
        API->>DB: Upsert by ticketUuid ($setOnInsert)
        alt Newly inserted ticket
            DB-->>API: Inserted (upsertedCount = 1)
            API->>DB: Atomically $inc Trip totalTicketsIssued & totalRevenue
        else Duplicate retry (already exists)
            DB-->>API: Already exists (upsertedCount = 0)
            Note over API: Skip revenue update so money is not counted twice
        end
    end
    API-->>App: 200 OK (list of synced ticketUuids)
    App->>Store: Mark synced / remove from pendingSyncQueue
```

### 4.3 Sensor Count Ingestion & Negative-Count Guard (`UC-07`, `FR-07`, `FR-08`)

```mermaid
sequenceDiagram
    participant Sim as Sensor Simulator
    participant API as Express REST API
    participant DB as MongoDB
    actor P as Commuter App

    Sim->>API: POST /api/sensors/event (busId, tripId, stopId, ALIGHTING)
    API->>DB: Atomic update: occupancy = max(0, occupancy - 1)
    DB-->>API: Updated currentOccupancy (and previous count)
    alt Was already 0 before ALIGHTING
        API->>DB: Save PassengerCounts log with anomalyFlag = true
    else Normal count >= 0
        API->>DB: Save PassengerCounts log with anomalyFlag = false
    end
    API->>DB: Recompute crowdTier (SEATS_AVAILABLE / STANDING_ONLY / OVERCROWDED)
    API-->>Sim: 200 OK (currentOccupancy, crowdTier)

    P->>API: GET /api/buses/occupancy?routeId=...
    API->>DB: Query active buses on route
    DB-->>API: Bus list with currentOccupancy & crowdTier
    API-->>P: Display Green / Yellow / Red crowd badge
```

### 4.4 Ticket Verification Edge Cases (`FR-04`)
- **Valid Ticket:** Signature matches, `tripId` matches active trip, and `status === "VALID"` → returns green `VALID` screen.
- **Tampered QR:** HMAC-SHA256 check fails → returns red `INVALID (Tampered)` alert.
- **Wrong Bus / Expired Trip:** `tripId` does not match or trip is `CLOSED` → returns red `EXPIRED` alert.

---

## 5. Technology Selection Justification (`TSK-305` / `DES-04`)

| Layer | Chosen Tool | Why We Chose It (Simple Justification) | Alternative Not Chosen |
| :--- | :--- | :--- | :--- |
| **Mobile App** | **React Native (Expo)** | Builds both Android and iOS apps from one JavaScript codebase (`NFR-06`). Meets the CSE 3200 rule that forbids a plain website (`§2.4`). Easy testing on real phones via Expo Go. | Native Kotlin + Swift (takes twice the time to build two apps). |
| **Backend Server** | **Node.js + Express.js** | Uses JavaScript just like React Native, so team members can share validation logic and models easily. Fast non-blocking I/O handles simultaneous sensor events well (`NFR-01`). | Django / Spring Boot (heavier setup and switches languages between frontend and backend). |
| **Database** | **MongoDB** | Stores route stops and offline ticket batches cleanly as JSON-like documents. Built-in atomic operators (`$inc`, `$setOnInsert`) and partial unique indexes protect against concurrency bugs. | MySQL / PostgreSQL (needs extra migration scripts whenever nested stop/event structures evolve). |
| **Offline Storage** | **AsyncStorage** | Built directly into the Expo managed workflow (`NFR-06`), requires zero native C++ setup, and saves offline tickets reliably across app restarts (`NFR-02`). | Custom native SQLite module (more setup complexity for simple JSON queue storage). |
| **Security** | **JWT + bcrypt + HMAC-SHA256** | Standard, lightweight tools for login sessions, safe password storage, and offline QR verification without needing internet (`NFR-03`). | Session cookies (less friendly for stateless mobile REST APIs). |
| **Testing & QA** | **Jest + Supertest** | Runs fast automated unit and API tests (boundary values, offline duplicate sync, negative counts) with zero manual setup (`NFR-05`). | Manual Postman testing only (slow and easy to miss regressions). |

---

## 6. Sign-off & Review Status

### Sprint 3 Audit Checklist
- [x] All `FR-01` to `FR-12` and `NFR-01` to `NFR-06` from `docs/SRS.md` are mapped to API endpoints and schemas.
- [x] Concurrency risks (double active shift, lost sensor counts, negative occupancy, duplicate offline sync) have explicit DB fixes.
- [x] Fare rule changes are versioned without mutating historical trips or tickets.
- [x] Sequence diagrams cover online flow, offline sync flow, and edge cases.

- **Prepared & Reviewed by:** `Wahid Galib` (Roll: `2203121`) — December 2026
- **Status:** Audited on `audit/TSK-301-305-design-review` and integrated into `develop`.
