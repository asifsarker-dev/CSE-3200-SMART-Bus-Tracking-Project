/**
 * Passenger Counting Simulation Engine (FR-07, FR-12, TSK-501)
 * Emulates front/rear door boarding and alighting events along route stops.
 */

const DEFAULT_STOPS = ['STP-01', 'STP-02', 'STP-03', 'STP-04'];

function generateStopEvents({ busId, tripId, stopId, rushHour = false, includeAnomaly = false }) {
  const events = [];
  const boardCount = rushHour ? 8 : 3;
  const alightCount = rushHour ? 2 : 1;

  for (let i = 0; i < boardCount; i++) {
    events.push({
      busId,
      tripId,
      stopId,
      eventType: 'BOARDING',
      door: i % 2 === 0 ? 'FRONT' : 'REAR',
      timestamp: new Date().toISOString(),
    });
  }

  for (let i = 0; i < alightCount; i++) {
    events.push({
      busId,
      tripId,
      stopId,
      eventType: 'ALIGHTING',
      door: 'REAR',
      timestamp: new Date().toISOString(),
    });
  }

  if (includeAnomaly) {
    events.push({
      busId,
      tripId,
      stopId,
      eventType: 'ALIGHTING',
      door: 'FRONT',
      timestamp: new Date().toISOString(),
    });
  }

  return events;
}

async function sendSensorEvent(apiBaseUrl, payload) {
  const res = await fetch(`${apiBaseUrl}/sensors/event`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

async function runSimulation({
  apiBaseUrl = process.env.API_BASE_URL || 'http://127.0.0.1:5000/api',
  busId,
  tripId,
  stops = DEFAULT_STOPS,
  rushHour = false,
  delayMs = 400,
}) {
  if (!busId) {
    throw new Error('busId is required to run sensor simulation');
  }

  console.log(`Starting sensor simulation for bus ${busId} (rushHour=${rushHour})...`);
  const results = [];

  for (const stopId of stops) {
    const events = generateStopEvents({ busId, tripId, stopId, rushHour });
    for (const evt of events) {
      const reply = await sendSensorEvent(apiBaseUrl, evt);
      results.push(reply);
      console.log(
        `[${stopId}] ${evt.eventType} (${evt.door}) -> occupancy=${reply.currentOccupancy}, tier=${reply.crowdTier}`
      );
      if (delayMs > 0) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  }

  console.log(`Simulation finished. Sent ${results.length} events.`);
  return results;
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const getArg = (flag) => {
    const idx = args.indexOf(flag);
    return idx !== -1 ? args[idx + 1] : undefined;
  };

  const busId = getArg('--busId') || process.env.SIM_BUS_ID;
  const tripId = getArg('--tripId') || process.env.SIM_TRIP_ID;
  const rushHour = args.includes('--rush');
  const delayMs = Number(getArg('--delay') || 300);

  if (!busId) {
    console.error('Usage: node sensorSimulator.js --busId <BUS_OBJECT_ID> [--tripId <TRIP_ID>] [--rush]');
    process.exit(1);
  }

  runSimulation({ busId, tripId, rushHour, delayMs }).catch((err) => {
    console.error('Simulation error:', err.message);
    process.exit(1);
  });
}

module.exports = { generateStopEvents, sendSensorEvent, runSimulation };
