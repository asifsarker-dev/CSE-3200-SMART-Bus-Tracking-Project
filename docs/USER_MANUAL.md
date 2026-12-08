# Operator & Conductor User Manual
## Smart Public Bus E-Ticketing & Passenger Counting System

**Course:** CSE 3200 — System Development Project  
**Author:** Md Asif Sarker (`2203131`)  
**Version:** 1.0  

---

## 1. System Requirements

### Backend Server
- **Node.js:** v18.x LTS or higher
- **MongoDB:** Local MongoDB Community Server or MongoDB Atlas URI
- **Network:** Port `5000` accessible on local LAN for mobile devices

### Mobile Application (Conductor Portal)
- **OS:** Android 8.0+ or iOS 14.0+
- **Runtime:** Expo Go app (SDK 58) or Android Studio Emulator

---

## 2. Quick Start Setup

### 2.1 Start the Backend Server
```bash
cd server
cp .env.example .env       # Configure MONGO_URI, JWT_SECRET, HMAC_SECRET
npm install
npm run seed               # Seeds default conductor, buses, routes, and fare rules
npm start                  # Starts Express API on http://localhost:5000
```

### 2.2 Start the Mobile App
```bash
cd client
npm install
npx expo start
```
> **Testing on a Physical Phone:** Set `EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:5000/api` in `client/.env` or update `client/src/config/api.js` so your phone can reach the local Express server.

---

## 3. Conductor Operational Workflow

### Step 1: Log In & Bind Shift (`FR-01`)
1. Open the **Smart Bus E-Ticketing** mobile app.
2. Enter your **Username** and **Password / PIN** (seeded demo account: `conductor1` / `1234`) and tap **Log In**.
3. Select the assigned **Bus** (e.g., `Rajshahi-Metro-Ba-11-2026`) and **Route**.
4. Tap **Start Shift**. The header card will now display your active route and live ticket/cash totals.

### Step 2: Select Stops & Passenger Details (`FR-02`)
1. Tap the passenger's **Boarding Stop** and **Destination Stop**.
   - Use **Swap Stops** for quick return-trip selection.
2. Choose **Passenger Type**: `REGULAR`, `STUDENT`, or `SENIOR`.
3. Adjust **Passengers** (`1` to `5`) using the `-` and `+` stepper buttons.
4. Confirm the **Calculated Fare** shown in BDT.

### Step 3: Issue & Present Digital Ticket (`FR-03`)
1. Tap **Confirm & Issue Ticket**.
2. The screen transitions smoothly to the **Digital E-Ticket Receipt**, displaying:
   - Paid fare in BDT
   - Route segment and passenger category
   - Cryptographically signed **QR Code** and unique Ticket UUID
3. Show the QR screen to the passenger (if requested), then tap **Issue Next Ticket** to return immediately to the ticketing screen.

### Step 4: End Shift & Financial Settlement (`FR-10`)
1. At the end of the route shift, tap **End Shift & Settle**.
2. Confirm the prompt (**End Shift**) to prevent accidental closure.
3. The system locks the trip and displays the final **Tickets Issued** and **Total Revenue (BDT)** summary.

### Step 5: View Shift History & Leakage Audit (`FR-10`, `FR-11`)
1. Tap **History** in the ticketing header (or **View Shift History & Audit** after logging in).
2. View total sessions, total tickets, total collected BDT, and per-shift revenue vs. sensor boarding discrepancy (`No Leakage`, `Low Risk`, `High Risk`).
3. Pull down to refresh live session totals.

---

## 4. Troubleshooting

| Issue | Possible Cause | Resolution |
| :--- | :--- | :--- |
| **"Could not reach server"** on Login | Backend not running or wrong IP on physical phone | Verify `npm start` is running in `server/` and `API_BASE_URL` uses your machine's LAN IP (not `localhost`). |
| **"Select valid stops"** | Boarding and destination stops are identical | Select two different stops or tap **Swap Stops**. |
| **Shift already active** | Previous shift on the same bus was not closed | Close the previous active trip via **End Shift & Settle** before starting a new one. |
