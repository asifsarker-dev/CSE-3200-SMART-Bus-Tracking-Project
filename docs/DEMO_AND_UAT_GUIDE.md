# Working Demo Walkthrough & UAT Guide

**Course:** CSE 3200 — System Development Project  
**Task References:** `TSK-603` (User Acceptance Testing), `TSK-606` (Demo Walkthrough)  
**Prepared By:** Md Asif Sarker (`2203131`)  

---

## 1. Demo Walkthrough Script (3–4 Minutes)

Follow this sequence when recording the live demo video or presenting to the course instructor:

### Scene 1: System Startup & Automated Test Verification (30s)
1. Open terminal in `server/` and run `npm test` to show all Jest + Supertest checks passing.
2. Start the backend server (`npm start`) and confirm `/api/health` returns `{ status: "ok" }`.

### Scene 2: Conductor Login & Shift Binding (45s)
1. Launch the React Native app in Expo Go / Android Emulator.
2. Demonstrate invalid login error banner (inline validation feedback).
3. Log in with `conductor1` / `1234`, select bus & route, and tap **Start Shift**.

### Scene 3: Rapid Stop-to-Stop Ticketing & QR Receipt (60s)
1. Select **Boarding Stop** and **Destination Stop**; highlight the instant fare preview update.
2. Switch **Passenger Type** from `REGULAR` to `STUDENT` to demonstrate dynamic concession pricing.
3. Increment **Passengers** to `2` and tap **Swap Stops** to show quick return-trip ergonomics.
4. Tap **Confirm & Issue Ticket** -> display the animated **Digital E-Ticket Receipt** with scannable QR code and HMAC-signed payload.
5. Tap **Issue Next Ticket** and show the updated ticket count and cash total in the top header card.

### Scene 4: End Shift & Settlement (30s)
1. Tap **End Shift & Settle**.
2. Show the confirmation dialog guarding against accidental taps.
3. Confirm **End Shift** and display the final settlement alert.

---

## 2. User Acceptance Testing (UAT) Checklist (`TSK-603`)

To be filled during UAT sessions with a conductor/commuter tester:

| UAT ID | Test Scenario | Expected Outcome | Pass / Fail | Tester Feedback |
| :--- | :--- | :--- | :--- | :--- |
| `UAT-01` | Conductor logs in and binds shift in < 15s | Login & bus/route binding succeeds cleanly | `[ ]` | |
| `UAT-02` | One-hand stop selection on 5.5"+ phone | All buttons >= 48px, readable in daylight | `[ ]` | |
| `UAT-03` | Fare calculation for Regular vs. Student | Accurate BDT fare displayed immediately | `[ ]` | |
| `UAT-04` | Ticket issuance & QR display speed | Receipt renders smoothly with clear QR code | `[ ]` | |
| `UAT-05` | Accidental tap protection on End Shift | Confirmation modal prevents accidental closure | `[ ]` | |
| `UAT-06` | Shift summary matches cash collected | Total tickets & revenue match manual count | `[ ]` | |

---

## 3. UAT Sign-off

- **Lead Builder (Demo & UI):** Md Asif Sarker (`2203131`) — Date: ______________
- **QA Auditor (Verification & RTM):** Wahid Galib (`2203121`) — Date: ______________
