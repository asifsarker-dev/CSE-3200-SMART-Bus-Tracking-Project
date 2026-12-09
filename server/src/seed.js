require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDB } = require('./config/db');
const User = require('./models/User');
const Bus = require('./models/Bus');
const Route = require('./models/Route');
const Fare = require('./models/Fare');
const SurveyResponse = require('./models/SurveyResponse');

async function seed() {
  await connectDB();

  const passwordHash = await bcrypt.hash('1234', 10);
  const conductors = [
    { username: 'conductor1', name: 'Kamrul Hasan' },
    { username: 'conductor2', name: 'Tariqul Islam' },
    { username: 'conductor3', name: 'Rafiqul Islam' },
    { username: 'conductor4', name: 'Sajjad Hossain' },
    { username: 'conductor5', name: 'Mehedi Hasan' },
  ];

  for (const c of conductors) {
    await User.findOneAndUpdate(
      { username: c.username },
      { name: c.name, username: c.username, passwordHash, role: 'conductor', isActive: true },
      { upsert: true, new: true }
    );
  }

  const busNumbers = [
    'Rajshahi-Metro-Ba-11-2026',
    'Rajshahi-Metro-Ba-11-2027',
    'Rajshahi-Metro-Ba-11-2028',
    'Rajshahi-Metro-Ba-11-2029',
  ];

  for (const reg of busNumbers) {
    await Bus.findOneAndUpdate(
      { registrationNumber: reg },
      {
        registrationNumber: reg,
        seatingCapacity: 40,
        maxTotalCapacity: 60,
      },
      { upsert: true, new: true }
    );
  }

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

  const surveySamples = [
    {
      studentId: '2203133',
      name: 'Md Abdullah Al Ahad',
      frequency: 'Daily',
      mainIssue: 'Change / Fare Dispute',
      feedback: 'Conductors often have no loose change in the morning; digital fixed fares by stop will stop arguments.',
      submittedAt: new Date('2026-11-14T08:42:00+06:00'),
    },
    {
      studentId: '2203124',
      name: 'Ishtiak Ahmed Anan',
      frequency: 'Daily',
      mainIssue: 'No Crowd Info',
      feedback: 'Would help a lot to see if a bus already has standing-only passengers before waiting 15 minutes at Talaimari.',
      submittedAt: new Date('2026-11-16T10:15:00+06:00'),
    },
    {
      studentId: '2203139',
      name: 'Abdullah Al Kafi',
      frequency: '3-4 Days/Week',
      mainIssue: 'Student Concession Hassle',
      feedback: 'A clear student discount toggle on the digital ticket avoids having to argue every time with new conductors.',
      submittedAt: new Date('2026-11-18T14:25:00+06:00'),
    },
    {
      studentId: '2203127',
      name: 'Jit Banerjee Mithun',
      frequency: 'Daily',
      mainIssue: 'Paper Ticket Delay',
      feedback: 'During rush hour at Zero Point, tearing paper tickets slows down boarding. Quick tap receipts are much better.',
      submittedAt: new Date('2026-11-20T17:10:00+06:00'),
    },
    {
      studentId: '2203137',
      name: 'Ibn Sinan Mahdi',
      frequency: 'Weekly',
      mainIssue: 'Overcrowding',
      feedback: 'Counting actual passengers at peak hours should help bus operators dispatch extra buses when needed.',
      submittedAt: new Date('2026-11-22T11:50:00+06:00'),
    },
    {
      studentId: '2203040',
      name: 'M M Saklain',
      frequency: '3-4 Days/Week',
      mainIssue: 'Receipt / Proof of Payment',
      feedback: 'A QR receipt on screen is useful so checkers do not ask twice for the same fare on longer routes.',
      submittedAt: new Date('2026-11-25T16:05:00+06:00'),
    },
  ];

  for (const item of surveySamples) {
    await SurveyResponse.findOneAndUpdate(
      { studentId: item.studentId },
      item,
      { upsert: true, new: true }
    );
  }

  console.log('Seed completed: conductor1 / 1234, Route R-04, Fare v1, Bus Rajshahi-Metro-Ba-11-2026, 6 SurveyResponses');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
