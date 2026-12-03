require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDB } = require('./config/db');
const User = require('./models/User');
const Bus = require('./models/Bus');
const Route = require('./models/Route');
const Fare = require('./models/Fare');

async function seed() {
  await connectDB();

  const passwordHash = await bcrypt.hash('1234', 10);
  await User.findOneAndUpdate(
    { username: 'conductor1' },
    { name: 'Kamrul Hasan', username: 'conductor1', passwordHash, role: 'conductor', isActive: true },
    { upsert: true, new: true }
  );

  await Bus.findOneAndUpdate(
    { registrationNumber: 'Rajshahi-Metro-Ba-11-2026' },
    {
      registrationNumber: 'Rajshahi-Metro-Ba-11-2026',
      seatingCapacity: 40,
      maxTotalCapacity: 60,
    },
    { upsert: true, new: true }
  );

  const route = await Route.findOneAndUpdate(
    { routeCode: 'R-04' },
    {
      routeCode: 'R-04',
      routeName: 'Talaimari - Zero Point - Railgate',
      stops: [
        { stopId: 'STP-01', stopName: 'Talaimari', order: 1, distanceFromStartKm: 0 },
        { stopId: 'STP-02', stopName: 'Kajla', order: 2, distanceFromStartKm: 1.5 },
        { stopId: 'STP-03', stopName: 'Shaheb Bazar (Zero Point)', order: 3, distanceFromStartKm: 4.0 },
        { stopId: 'STP-04', stopName: 'Railgate', order: 4, distanceFromStartKm: 6.5 },
      ],
      isActive: true,
    },
    { upsert: true, new: true }
  );

  await Fare.findOneAndUpdate(
    { routeId: route._id, version: 1 },
    {
      routeId: route._id,
      version: 1,
      baseFare: 10,
      perKmRate: 2.5,
      minimumFare: 10,
      studentDiscountRate: 0.5,
      seniorDiscountRate: 0.3,
      isActive: true,
    },
    { upsert: true, new: true }
  );

  console.log('Seed completed: conductor1 / 1234, Route R-04, Fare v1, Bus Rajshahi-Metro-Ba-11-2026');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
