const request = require('supertest');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');
const Bus = require('../src/models/Bus');
const Route = require('../src/models/Route');
const Fare = require('../src/models/Fare');
const Trip = require('../src/models/Trip');
const Ticket = require('../src/models/Ticket');
const PassengerCount = require('../src/models/PassengerCount');
const { computeOccupancyStatus } = require('../src/utils/occupancy');
const { generateStopEvents } = require('../../simulation/sensorSimulator');

describe('Sprint 5 Passenger Counting & Offline Sync Audit (TSK-501, TSK-502, TSK-505, TSK-506)', () => {
  const ids = {
    userId: new mongoose.Types.ObjectId().toString(),
    busId: new mongoose.Types.ObjectId().toString(),
    routeId: new mongoose.Types.ObjectId().toString(),
    fareId: new mongoose.Types.ObjectId().toString(),
    tripId: new mongoose.Types.ObjectId().toString(),
  };

  const sampleRoute = {
    _id: ids.routeId,
    routeCode: 'R-04',
    routeName: 'Talaimari - Zero Point - Railgate',
    isActive: true,
    stops: [
      { stopId: 'STP-01', stopName: 'Talaimari', order: 1, distanceFromStartKm: 0 },
      { stopId: 'STP-03', stopName: 'Shaheb Bazar', order: 3, distanceFromStartKm: 4.0 },
    ],
  };

  const sampleFare = {
    _id: ids.fareId,
    routeId: ids.routeId,
    version: 1,
    baseFare: 10,
    perKmRate: 2.5,
    minimumFare: 10,
    studentDiscountRate: 0.5,
    seniorDiscountRate: 0.3,
    isActive: true,
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('FR-08 (TSK-502): computeOccupancyStatus handles all boundary values', () => {
    expect(computeOccupancyStatus(0, 40, 60).crowdTier).toBe('SEATS_AVAILABLE');
    expect(computeOccupancyStatus(30, 40, 60).crowdTier).toBe('SEATS_AVAILABLE'); // 75% of 40
    expect(computeOccupancyStatus(31, 40, 60).crowdTier).toBe('STANDING_ONLY');
    expect(computeOccupancyStatus(60, 40, 60).crowdTier).toBe('STANDING_ONLY'); // 100% total
    expect(computeOccupancyStatus(61, 40, 60).crowdTier).toBe('OVERCROWDED');
    expect(computeOccupancyStatus(-5, 40, 60).currentOccupancy).toBe(0);
  });

  test('FR-07 (TSK-501): sensorSimulator generates valid boarding and alighting events', () => {
    const events = generateStopEvents({
      busId: ids.busId,
      tripId: ids.tripId,
      stopId: 'STP-01',
      rushHour: true,
    });
    expect(events.length).toBe(10); // 8 boarding + 2 alighting
    expect(events.filter((e) => e.eventType === 'BOARDING').length).toBe(8);
    expect(events.filter((e) => e.eventType === 'ALIGHTING').length).toBe(2);
  });

  test('FR-07 / UC-07: negative occupancy guard clamps at 0 and sets anomalyFlag', async () => {
    jest.spyOn(Bus, 'findById').mockResolvedValue({
      _id: ids.busId,
      seatingCapacity: 40,
      maxTotalCapacity: 60,
      currentOccupancy: 0,
      crowdTier: 'SEATS_AVAILABLE',
      activeTripId: ids.tripId,
    });

    jest.spyOn(Bus, 'findOneAndUpdate').mockResolvedValue({
      _id: ids.busId,
      seatingCapacity: 40,
      maxTotalCapacity: 60,
      currentOccupancy: 0,
      crowdTier: 'SEATS_AVAILABLE',
    });
    jest.spyOn(Trip, 'updateOne').mockResolvedValue({ modifiedCount: 1 });
    jest.spyOn(PassengerCount, 'create').mockResolvedValue({
      _id: new mongoose.Types.ObjectId().toString(),
    });

    const res = await request(app).post('/api/sensors/event').send({
      busId: ids.busId,
      stopId: 'STP-01',
      eventType: 'ALIGHTING',
      door: 'REAR',
    });

    expect(res.status).toBe(201);
    expect(res.body.currentOccupancy).toBe(0);
    expect(res.body.anomalyFlag).toBe(true);
    expect(res.body.crowdBadge).toBe('Green: Low');
  });

  test('FR-08 / FR-09: GET /api/buses/occupancy returns live crowd badge', async () => {
    jest.spyOn(Bus, 'findById').mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        _id: ids.busId,
        registrationNumber: 'Rajshahi-Metro-Ba-11-2026',
        seatingCapacity: 40,
        maxTotalCapacity: 60,
        currentOccupancy: 45,
        activeTripId: ids.tripId,
      }),
    });

    const res = await request(app).get(`/api/buses/occupancy?busId=${ids.busId}`);
    expect(res.status).toBe(200);
    expect(res.body.crowdTier).toBe('STANDING_ONLY');
    expect(res.body.crowdBadge).toBe('Yellow: Medium');
    expect(res.body.occupancyRate).toBe(75);
  });

  test('TST-03 / NFR-02 (TSK-505, TSK-506): offline sync stress test prevents duplicate revenue', async () => {
    const passwordHash = await bcrypt.hash('1234', 10);
    jest.spyOn(User, 'findOne').mockResolvedValue({
      _id: ids.userId,
      name: 'Kamrul Hasan',
      username: 'conductor1',
      passwordHash,
      role: 'conductor',
      isActive: true,
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'conductor1', password: '1234' });
    const token = loginRes.body.token;

    jest.spyOn(Trip, 'findById').mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        _id: ids.tripId,
        busId: ids.busId,
        conductorId: ids.userId,
        routeId: ids.routeId,
        fareRuleId: ids.fareId,
        status: 'ACTIVE',
      }),
    });
    jest.spyOn(Route, 'findById').mockReturnValue({
      lean: jest.fn().mockResolvedValue(sampleRoute),
    });
    jest.spyOn(Fare, 'findById').mockReturnValue({
      lean: jest.fn().mockResolvedValue(sampleFare),
    });

    const storedUuids = new Set();
    let totalTripRevenue = 0;

    jest.spyOn(Ticket, 'updateOne').mockImplementation(async ({ ticketUuid }) => {
      if (storedUuids.has(ticketUuid)) {
        return { upsertedCount: 0 };
      }
      storedUuids.add(ticketUuid);
      return { upsertedCount: 1 };
    });

    const tripUpdateSpy = jest.spyOn(Trip, 'updateOne').mockImplementation(async (_q, update) => {
      totalTripRevenue += update.$inc.totalRevenue || 0;
      return { modifiedCount: 1 };
    });

    const batch10 = Array.from({ length: 10 }, (_, idx) => ({
      ticketUuid: `OFFLINE_dev1_1700000_${idx}`,
      tripId: ids.tripId,
      fromStopId: 'STP-01',
      toStopId: 'STP-03',
      passengerCategory: 'REGULAR',
      passengerCount: 1,
      issuedAt: new Date().toISOString(),
    }));

    // First sync: all 10 tickets should be inserted (10 * 20 BDT = 200 BDT)
    const firstSync = await request(app)
      .post('/api/tickets/sync')
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: batch10 });

    expect(firstSync.status).toBe(200);
    expect(firstSync.body.summary.newlySynced).toBe(10);
    expect(firstSync.body.summary.duplicatesSkipped).toBe(0);
    expect(totalTripRevenue).toBe(200);

    // Retry same 10 + 2 new tickets: only 2 new tickets should add revenue (total 240 BDT)
    const retryBatch = [
      ...batch10,
      {
        ticketUuid: 'OFFLINE_dev1_1700000_10',
        tripId: ids.tripId,
        fromStopId: 'STP-01',
        toStopId: 'STP-03',
        passengerCategory: 'REGULAR',
        passengerCount: 1,
        issuedAt: new Date().toISOString(),
      },
      {
        ticketUuid: 'OFFLINE_dev1_1700000_11',
        tripId: ids.tripId,
        fromStopId: 'STP-01',
        toStopId: 'STP-03',
        passengerCategory: 'REGULAR',
        passengerCount: 1,
        issuedAt: new Date().toISOString(),
      },
    ];

    const secondSync = await request(app)
      .post('/api/tickets/sync')
      .set('Authorization', `Bearer ${token}`)
      .send({ tickets: retryBatch });

    expect(secondSync.status).toBe(200);
    expect(secondSync.body.summary.newlySynced).toBe(2);
    expect(secondSync.body.summary.duplicatesSkipped).toBe(10);
    expect(totalTripRevenue).toBe(240);
    expect(tripUpdateSpy).toHaveBeenCalledTimes(12);
  });

  test('FR-11: GET /api/reports/audit flags revenue discrepancy', async () => {
    const passwordHash = await bcrypt.hash('1234', 10);
    jest.spyOn(User, 'findOne').mockResolvedValue({
      _id: ids.userId,
      name: 'Kamrul Hasan',
      username: 'conductor1',
      passwordHash,
      role: 'conductor',
      isActive: true,
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'conductor1', password: '1234' });
    const token = loginRes.body.token;

    jest.spyOn(Trip, 'find').mockReturnValue({
      sort: jest.fn().mockReturnValue({
        limit: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue([
            {
              _id: ids.tripId,
              busId: ids.busId,
              status: 'CLOSED',
              totalSensorBoardings: 120,
              totalSensorAlightings: 118,
              totalTicketsIssued: 85,
              totalRevenue: 1700,
            },
          ]),
        }),
      }),
    });

    const res = await request(app)
      .get('/api/reports/audit')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.reports[0].discrepancy).toBe(35);
    expect(res.body.reports[0].leakageRisk).toBe('HIGH');
  });
});
