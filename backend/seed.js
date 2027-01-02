import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import * as M from './models/index.js';
import { RATES, localDate } from './rules/billing.js';
import { seedPharmacy } from './scripts/seed-pharmacy.js';

if (!process.env.SEED_PASSWORD) {
  console.error('SEED_PASSWORD is missing in .env');
  process.exit(1);
}

await mongoose.connect(process.env.MONGODB_URI);
// Create collections and indexes before any transaction runs
for (const m of Object.values(mongoose.models)) await m.init();

// DEMO layout only: G01–G07 non-AC, G08–G10 AC, F01–F07 AC, F08–F10 ICU
const code = (p, n) => p + String(n).padStart(2, '0');
for (let n = 1; n <= 10; n++) {
  const beds = [
    [code('G', n), 'Ground', n <= 7 ? 'NON_AC' : 'AC'],
    [code('F', n), 'First', n <= 7 ? 'AC' : 'ICU'],
  ];
  for (const [bedCode, floor, roomType] of beds) {
    await M.Bed.updateOne(
      { bedCode },
      { $setOnInsert: { floor, roomType, status: 'AVAILABLE' } },
      { upsert: true }
    );
  }
}

// SAMPLE lab price list only: replace with the hospital's official price list
for (const [c, name, rupees] of [
  ['CBC', 'Complete blood count', 300],
  ['FBS', 'Fasting blood sugar', 100],
  ['LIPID', 'Lipid profile', 600],
  ['LFT', 'Liver function test', 700],
  ['KFT', 'Kidney function test', 700],
  ['URINE', 'Urine routine', 150],
  ['TSH', 'Thyroid (TSH)', 350],
]) {
  await M.LabTest.updateOne(
    { code: c },
    { $setOnInsert: { name, pricePaise: rupees * 100, active: true } },
    { upsert: true }
  );
}

const receptionHash = await bcrypt.hash(process.env.SEED_PASSWORD, 12);
await M.User.updateOne(
  { username: 'reception' },
  {
    $setOnInsert: {
      role: 'RECEPTION',
      passwordHash: receptionHash,
      active: true,
    },
  },
  { upsert: true }
);

const receptionUser = await M.User.findOne({ username: 'reception' });

// Seed fictional demo patients only if patients collection is empty
const patientCount = await M.Patient.countDocuments();
if (patientCount === 0) {
  const now = new Date();
  const daysAgo = (d) => new Date(now.getTime() - d * 86400000);
  const year = localDate(now).slice(0, 4);

  const [p1, p2, p3, p4] = await M.Patient.insertMany([
    {
      patientId: 'SWP-000001',
      name: 'Aarav Sharma',
      phone: '9876543210',
      ageYears: 34,
      gender: 'Male',
      address: '12 Lakeview Road, Demo City',
      bloodGroup: 'O+',
      emergencyName: 'Priya Sharma',
      emergencyPhone: '9876543210',
    },
    {
      patientId: 'SWP-000002',
      name: 'Priya Sharma',
      phone: '9876543210', // Shared phone number demo
      ageYears: 31,
      gender: 'Female',
      address: '12 Lakeview Road, Demo City',
      bloodGroup: 'A+',
      emergencyName: 'Aarav Sharma',
      emergencyPhone: '9876543210',
    },
    {
      patientId: 'SWP-000003',
      name: 'Ramesh Rao',
      phone: '9123456789',
      ageYears: 58,
      gender: 'Male',
      address: '45 Temple Street, Demo City',
      bloodGroup: 'B+',
      emergencyName: 'Lakshmi Rao',
      emergencyPhone: '9123456780',
    },
    {
      patientId: 'SWP-000004',
      name: 'Kavya Nair',
      phone: '9000011122',
      ageYears: 42,
      gender: 'Female',
      address: '8 Green Park, Demo City',
      bloodGroup: 'Unknown',
      emergencyName: 'Arjun Nair',
      emergencyPhone: '9000011123',
    },
  ]);

  // p1: paid visit 10 days ago -> eligible for FREE revisit (Day 11 of 20)
  const v1 = await M.OpVisit.create({
    opNumber: `SWOP-${year}-000001`,
    patient: p1._id,
    visitAt: daysAgo(10),
    token: 1,
    department: 'General Medicine',
    doctorName: 'Dr. Ananya Reddy',
    problem: 'Seasonal fever and body ache',
    systolic: 120,
    diastolic: 80,
    temperatureC: 37.8,
    pulse: 84,
    spo2: 98,
    weightKg: 72,
    feePaise: 20000,
    feeReason: 'NEW',
    status: 'COMPLETED',
  });
  const b1 = await M.Bill.create({
    billNumber: `SWB-${year}-000001`,
    patient: p1._id,
    opVisit: v1._id,
    lines: [{ label: 'OP registration', qty: 1, ratePaise: 20000, amountPaise: 20000 }],
    totalPaise: 20000,
  });
  await M.Payment.create({
    paymentNumber: `SWPAY-${year}-000001`,
    requestKey: 'seed-pay-000001',
    patient: p1._id,
    bill: b1._id,
    opVisit: v1._id,
    type: 'PAYMENT',
    method: 'CASH',
    amountPaise: 20000,
    demo: true,
    receivedBy: receptionUser._id,
    createdAt: daysAgo(10),
    updatedAt: daysAgo(10),
  });

  // p3: paid visit 20 days ago (Day 21!) -> window EXPIRED, pays ₹200 again
  const v2 = await M.OpVisit.create({
    opNumber: `SWOP-${year}-000002`,
    patient: p3._id,
    visitAt: daysAgo(20),
    token: 2,
    department: 'Cardiology',
    doctorName: 'Dr. Vikram Menon',
    problem: 'Routine blood pressure review',
    systolic: 138,
    diastolic: 88,
    temperatureC: 36.7,
    pulse: 76,
    spo2: 97,
    weightKg: 78,
    feePaise: 20000,
    feeReason: 'NEW',
    status: 'COMPLETED',
  });
  const b2 = await M.Bill.create({
    billNumber: `SWB-${year}-000002`,
    patient: p3._id,
    opVisit: v2._id,
    lines: [{ label: 'OP registration', qty: 1, ratePaise: 20000, amountPaise: 20000 }],
    totalPaise: 20000,
  });
  await M.Payment.create({
    paymentNumber: `SWPAY-${year}-000002`,
    requestKey: 'seed-pay-000002',
    patient: p3._id,
    bill: b2._id,
    opVisit: v2._id,
    type: 'PAYMENT',
    method: 'UPI',
    amountPaise: 20000,
    demo: true,
    receivedBy: receptionUser._id,
    createdAt: daysAgo(20),
    updatedAt: daysAgo(20),
  });

  // p4: currently admitted on G01 (3 days ago) with 1 medication entry + advance
  const bedG01 = await M.Bed.findOneAndUpdate(
    { bedCode: 'G01' },
    { status: 'OCCUPIED' },
    { returnDocument: 'after' }
  );
  const adm = await M.Admission.create({
    ipNumber: `SWIP-${year}-000001`,
    patient: p4._id,
    admittedAt: daysAgo(3),
    doctorName: 'Dr. Ananya Reddy',
    reason: 'Observation for viral gastritis',
    stays: [
      {
        from: daysAgo(3),
        bed: bedG01._id,
        bedCode: bedG01.bedCode,
        roomType: bedG01.roomType,
        ratePaise: RATES[bedG01.roomType],
      },
    ],
    status: 'ACTIVE',
  });
  await M.MedEntry.create({
    admission: adm._id,
    date: localDate(daysAgo(2)),
    medicine: 'IV Saline & Pantoprazole',
    dose: '500ml + 40mg',
    frequency: 'OD',
    quantity: 1,
    amountPaise: 50000,
    recordedBy: receptionUser._id,
  });
  await M.Payment.create({
    paymentNumber: `SWPAY-${year}-000003`,
    requestKey: 'seed-pay-000003',
    patient: p4._id,
    admission: adm._id,
    type: 'PAYMENT',
    method: 'CARD',
    amountPaise: 200000,
    demo: true,
    reason: 'Initial admission advance',
    receivedBy: receptionUser._id,
    createdAt: daysAgo(3),
    updatedAt: daysAgo(3),
  });

  // Seed one bed in CLEANING & one in MAINTENANCE so dashboard bed counts show variety
  await M.Bed.updateOne({ bedCode: 'G02' }, { status: 'CLEANING' });
  await M.Bed.updateOne({ bedCode: 'F07' }, { status: 'MAINTENANCE' });

  // Sync counters
  await M.Counter.bulkWrite([
    { updateOne: { filter: { _id: 'SWP' }, update: { $set: { seq: 4 } }, upsert: true } },
    { updateOne: { filter: { _id: `SWOP-${year}` }, update: { $set: { seq: 2 } }, upsert: true } },
    { updateOne: { filter: { _id: `SWIP-${year}` }, update: { $set: { seq: 1 } }, upsert: true } },
    { updateOne: { filter: { _id: `SWB-${year}` }, update: { $set: { seq: 2 } }, upsert: true } },
    { updateOne: { filter: { _id: `SWPAY-${year}` }, update: { $set: { seq: 3 } }, upsert: true } },
  ]);

  console.log('Seeded fictional demo patients, visits, active admission & bed states');
}

console.log('Seeded beds (20), lab tests (7), and user (reception)');
await seedPharmacy();
await mongoose.disconnect();
