const request = require('supertest');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');
const { calculateFare } = require('../src/utils/fareCalculator');
const { computeOccupancyStatus } = require('../src/utils/occupancy');

describe('TSK-601 (TST-01): Equivalence Partitioning & Boundary Value Analysis', () => {
  const stops = [
    { stopId: 'STP-01', stopName: 'Talaimari', order: 1, distanceFromStartKm: 0 },
    { stopId: 'STP-02', stopName: 'Kajla', order: 2, distanceFromStartKm: 1.5 },
    { stopId: 'STP-03', stopName: 'Shaheb Bazar', order: 3, distanceFromStartKm: 4.0 },
    { stopId: 'STP-04', stopName: 'Railgate', order: 4, distanceFromStartKm: 6.5 },
  ];

  const fareRule = {
    version: 1,
    baseFare: 10,
    perKmRate: 2.5,
    minimumFare: 10,
    studentDiscountRate: 0.5,
    seniorDiscountRate: 0.3,
  };

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('EP-01 & BVA-01: Distance Fare Calculation (FR-02)', () => {
    test('EP-Valid: computes REGULAR, STUDENT, and SENIOR fares across stops', () => {
      // 4.0 km -> raw = 10 + 4 * 2.5 = 20 BDT
      expect(
        calculateFare({ stops, fareRule, fromStopId: 'STP-01', toStopId: 'STP-03', passengerCategory: 'REGULAR' }).totalFare
      ).toBe(20);
      expect(
        calculateFare({ stops, fareRule, fromStopId: 'STP-01', toStopId: 'STP-03', passengerCategory: 'STUDENT' }).totalFare
      ).toBe(10);
      expect(
        calculateFare({ stops, fareRule, fromStopId: 'STP-01', toStopId: 'STP-03', passengerCategory: 'SENIOR' }).totalFare
      ).toBe(14);
    });

    test('BVA: minimum fare floor applies on short segment and reverse direction works', () => {
      // 1.5 km -> raw = 13.75 -> student 50% = 6.875 -> clamped to minimumFare 10
      const shortStudent = calculateFare({
        stops,
        fareRule,
        fromStopId: 'STP-01',
        toStopId: 'STP-02',
        passengerCategory: 'STUDENT',
      });
      expect(shortStudent.totalFare).toBe(10);

      // Reverse direction (STP-04 -> STP-01) gives same distance
      const reverse = calculateFare({
        stops,
        fareRule,
        fromStopId: 'STP-04',
        toStopId: 'STP-01',
        passengerCategory: 'REGULAR',
      });
      expect(reverse.distanceKm).toBe(6.5);
    });

    test('EP-Invalid: same stop or unknown stop throws 400 error', () => {
      expect(() =>
        calculateFare({ stops, fareRule, fromStopId: 'STP-01', toStopId: 'STP-01' })
      ).toThrow('Boarding and destination stops cannot be the same');

      expect(() =>
        calculateFare({ stops, fareRule, fromStopId: 'STP-01', toStopId: 'STP-999' })
      ).toThrow('Invalid boarding or destination stop');
    });
  });

  describe('BVA-02: Occupancy & Crowd Tier Boundaries (FR-08)', () => {
    // Seating = 40 (75% = 30), MaxTotal = 60
    test.each([
      [-1, 0, 'SEATS_AVAILABLE'],
      [0, 0, 'SEATS_AVAILABLE'],
      [30, 30, 'SEATS_AVAILABLE'],
      [31, 31, 'STANDING_ONLY'],
      [60, 60, 'STANDING_ONLY'],
      [61, 61, 'OVERCROWDED'],
    ])('occupancy=%i -> expectedCount=%i, tier=%s', (input, expectedCount, expectedTier) => {
      const res = computeOccupancyStatus(input, 40, 60);
      expect(res.currentOccupancy).toBe(expectedCount);
      expect(res.crowdTier).toBe(expectedTier);
    });
  });

  describe('EP-02 & BVA-03: API Payload Validation Boundaries (SEC-01)', () => {
    async function getAuthToken() {
      const userId = new mongoose.Types.ObjectId().toString();
      const passwordHash = await bcrypt.hash('1234', 10);
      jest.spyOn(User, 'findOne').mockResolvedValue({
        _id: userId,
        name: 'Kamrul Hasan',
        username: 'conductor1',
        passwordHash,
        role: 'conductor',
        isActive: true,
      });
      const res = await request(app)
        .post('/api/auth/login')
        .send({ username: 'conductor1', password: '1234' });
      return res.body.token;
    }

    test('BVA: passengerCount < 1 or > 20 is rejected with 400', async () => {
      const token = await getAuthToken();
      const tripId = new mongoose.Types.ObjectId().toString();

      const zeroRes = await request(app)
        .post('/api/tickets/issue')
        .set('Authorization', `Bearer ${token}`)
        .send({ tripId, fromStopId: 'STP-01', toStopId: 'STP-02', passengerCount: 0 });
      expect(zeroRes.status).toBe(400);

      const overRes = await request(app)
        .post('/api/tickets/issue')
        .set('Authorization', `Bearer ${token}`)
        .send({ tripId, fromStopId: 'STP-01', toStopId: 'STP-02', passengerCount: 21 });
      expect(overRes.status).toBe(400);
    });

    test('BVA: sync batch size 0 or > 100 is rejected with 400', async () => {
      const token = await getAuthToken();

      const emptySync = await request(app)
        .post('/api/tickets/sync')
        .set('Authorization', `Bearer ${token}`)
        .send({ tickets: [] });
      expect(emptySync.status).toBe(400);

      const tripId = new mongoose.Types.ObjectId().toString();
      const oversized = Array.from({ length: 101 }, (_, i) => ({
        ticketUuid: `OFFLINE_test_${i}`,
        tripId,
        fromStopId: 'STP-01',
        toStopId: 'STP-02',
        issuedAt: new Date().toISOString(),
      }));

      const overSync = await request(app)
        .post('/api/tickets/sync')
        .set('Authorization', `Bearer ${token}`)
        .send({ tickets: oversized });
      expect(overSync.status).toBe(400);
    });
  });
});
