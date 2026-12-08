# Passenger Counting Simulation Suite (`TSK-501`)

Simulates bus front/rear door infrared sensor events (`BOARDING` and `ALIGHTING`) against `POST /api/sensors/event`.

## Usage
1. Start the backend server in `server/` (`npm run dev`).
2. Start an active shift on a bus (via the mobile app or API) so the bus has an `activeTripId`.
3. Run the simulator with the Bus ObjectId:
   ```powershell
   cd simulation
   node sensorSimulator.js --busId <BUS_OBJECT_ID>
   ```
   Add `--rush` for rush-hour passenger volume:
   ```powershell
   node sensorSimulator.js --busId <BUS_OBJECT_ID> --rush
   ```
