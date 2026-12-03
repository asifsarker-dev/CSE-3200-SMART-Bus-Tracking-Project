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
const { calculateFare } = require('../src/utils/fareCalculator');
const { signTicketPayload, verifyTicketSignature } = require('../src/utils/crypto');

describe('Sprint 4 Thin-Slice & Security Audit (TSK-406, TSK-407)', () => {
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
      { stopId: 'STP-02', stopName: 'Kajla', order: 2, distanceFromStartKm: 1.5 },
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

  test('FR-02: calculateFare computes regular and student fares accurately', () => {
    const regular = calculateFare({
      stops: sampleRoute.stops,
      fareRule: sampleFare,
      fromStopId: 'STP-01',
      toStopId: 'STP-03',
      passengerCategory: 'REGULAR',
    });
    expect(regular.distanceKm).toBe(4);
    expect(regular.totalFare).toBe(20); // 10 + 4 * 2.5

    const student = calculateFare({
      stops: sampleRoute.stops,
      fareRule: sampleFare,
      fromStopId: 'STP-01',
      toStopId: 'STP-03',
      passengerCategory: 'STUDENT',
    });
    expect(student.totalFare).toBe(10); // 50% off 20 = 10
  });

  test('FR-03 / NFR-03: HMAC ticket signature detects tampering', () => {
    const payload = {
      ticketUuid: 'TKT-test-1',
      tripId: ids.tripId,
      fromStopId: 'STP-01',
      toStopId: 'STP-03',
      fareAmount: 20,
      issuedAt: new Date('2026-12-03T10:00:00Z'),
    };
    const qrSignature = signTicketPayload(payload);
    expect(verifyTicketSignature({ ...payload, qrSignature })).toBe(true);
    expect(verifyTicketSignature({ ...payload, fareAmount: 5, qrSignature })).toBe(false);
  });

  test('SEC-01 (TSK-406): rejects unauthenticated ticket issue and invalid payloads', async () => {
    const noAuth = await request(app).post('/api/tickets/issue').send({});
    expect(noAuth.status).toBe(401);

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
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.token;

    // Invalid tripId + NoSQL injection key should be rejected cleanly with 400
    const badRes = await request(app)
      .post('/api/tickets/issue')
      .set('Authorization', `Bearer ${token}`)
      .send({
        tripId: 'not-an-object-id',
        fromStopId: 'STP-01',
        toStopId: 'STP-02',
        $ne: 1,
      });

    expect(badRes.status).toBe(400);
    expect(badRes.body.error).toBe('Validation failed');
  });

  test('VAL-01 (TSK-407): end-to-end thin slice (Login -> Start Trip -> Issue Ticket -> Verify -> End Trip)', async () => {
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
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.token;

    const busDoc = {
      _id: ids.busId,
      registrationNumber: 'Rajshahi-Metro-Ba-11-2026',
      activeTripId: null,
      save: jest.fn().mockResolvedValue(true),
    };
    jest.spyOn(Bus, 'findById').mockResolvedValue(busDoc);
    jest.spyOn(Route, 'findById').mockReturnValue({
      lean: jest.fn().mockResolvedValue(sampleRoute),
    });
    jest.spyOn(Fare, 'findOne').mockReturnValue({
      sort: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue(sampleFare),
      }),
    });

    const createdTrip = {
      _id: ids.tripId,
      busId: ids.busId,
      conductorId: ids.userId,
      routeId: ids.routeId,
      fareRuleId: ids.fareId,
      status: 'ACTIVE',
      totalTicketsIssued: 0,
      totalRevenue: 0,
      save: jest.fn().mockResolvedValue(true),
    };
    jest.spyOn(Trip, 'create').mockResolvedValue(createdTrip);

    const startRes = await request(app)
      .post('/api/trips/start')
      .set('Authorization', `Bearer ${token}`)
      .send({ busId: ids.busId, routeId: ids.routeId, direction: 'UP' });
    expect(startRes.status).toBe(201);
    expect(startRes.body.trip._id).toBe(ids.tripId);

    // Issue ticket
    jest.spyOn(Trip, 'findById').mockResolvedValue(createdTrip);
    jest.spyOn(Fare, 'findById').mockReturnValue({
      lean: jest.fn().mockResolvedValue(sampleFare),
    });
    let savedTicket = null;
    jest.spyOn(Ticket, 'create').mockImplementation(async (doc) => {
      savedTicket = { ...doc, _id: new mongoose.Types.ObjectId().toString() };
      return savedTicket;
    });
    jest.spyOn(Trip, 'findByIdAndUpdate').mockResolvedValue({
      ...createdTrip,
      totalTicketsIssued: 1,
      totalRevenue: 20,
    });

    const issueRes = await request(app)
      .post('/api/tickets/issue')
      .set('Authorization', `Bearer ${token}`)
      .send({
        tripId: ids.tripId,
        fromStopId: 'STP-01',
        toStopId: 'STP-03',
        passengerCategory: 'REGULAR',
        passengerCount: 1,
      });
    expect(issueRes.status).toBe(201);
    expect(issueRes.body.ticket.fareAmount).toBe(20);
    expect(issueRes.body.tripTotals.totalRevenue).toBe(20);

    // Verify issued ticket
    jest.spyOn(Ticket, 'findOne').mockReturnValue({
      lean: jest.fn().mockResolvedValue(savedTicket),
    });
    const verifyRes = await request(app)
      .post('/api/tickets/verify')
      .set('Authorization', `Bearer ${token}`)
      .send({ ticketUuid: savedTicket.ticketUuid, tripId: ids.tripId });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.valid).toBe(true);

    // End trip
    jest.spyOn(Bus, 'updateOne').mockResolvedValue({ modifiedCount: 1 });
    createdTrip.totalTicketsIssued = 1;
    createdTrip.totalRevenue = 20;
    const endRes = await request(app)
      .post(`/api/trips/${ids.tripId}/end`)
      .set('Authorization', `Bearer ${token}`);
    expect(endRes.status).toBe(200);
    expect(endRes.body.status).toBe('CLOSED');
    expect(endRes.body.totalRevenue).toBe(20);
  });
});
