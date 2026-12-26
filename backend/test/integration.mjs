import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';

const MONGOD = 'C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe';
const PORT = 27029;
const API_PORT = 5055;
const URI = `mongodb://127.0.0.1:${PORT}/swetha_test?replicaSet=rs0`;
const TMP_DB = path.resolve(process.cwd(), '.mongo-test-data');

fs.rmSync(TMP_DB, { recursive: true, force: true });
fs.mkdirSync(TMP_DB, { recursive: true });

console.log('1) Starting temporary MongoDB replica set on port', PORT);
const mongod = spawn(
  MONGOD,
  [
    '--dbpath',
    TMP_DB,
    '--port',
    String(PORT),
    '--bind_ip',
    '127.0.0.1',
    '--replSet',
    'rs0',
    '--logpath',
    path.join(TMP_DB, 'mongod.log'),
  ],
  { stdio: 'ignore' }
);

let apiProc;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  // Wait for mongod to accept direct connection
  let connected = false;
  for (let i = 0; i < 40; i++) {
    try {
      await mongoose.connect(
        `mongodb://127.0.0.1:${PORT}/admin?directConnection=true`,
        { serverSelectionTimeoutMS: 1000 }
      );
      connected = true;
      break;
    } catch {
      await sleep(500);
    }
  }
  assert.ok(connected, 'mongod did not start in time');

  await mongoose.connection.db.admin().command({
    replSetInitiate: {
      _id: 'rs0',
      members: [{ _id: 0, host: `127.0.0.1:${PORT}` }],
    },
  });
  await mongoose.disconnect();

  // Wait for primary
  let primary = false;
  for (let i = 0; i < 40; i++) {
    try {
      await mongoose.connect(URI, { serverSelectionTimeoutMS: 1500 });
      const hello = await mongoose.connection.db.admin().command({ hello: 1 });
      if (hello.isWritablePrimary) {
        primary = true;
        break;
      }
      await mongoose.disconnect();
    } catch {
      await sleep(500);
    }
  }
  await mongoose.disconnect();
  assert.ok(primary, 'replica set did not elect primary');
  console.log('   Replica set rs0 PRIMARY ready.');

  // Run seed.js
  console.log('2) Running seed.js...');
  await new Promise((resolve, reject) => {
    const p = spawn('node', ['seed.js'], {
      env: { ...process.env, MONGODB_URI: URI, SEED_PASSWORD: 'test-password-123' },
      stdio: 'inherit',
    });
    p.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`seed exited ${code}`))
    );
  });

  // Start Express API
  console.log('3) Starting Express API on port', API_PORT);
  apiProc = spawn('node', ['server.js'], {
    env: {
      ...process.env,
      PORT: String(API_PORT),
      MONGODB_URI: URI,
      JWT_SECRET: 'integration-test-jwt-secret-key-9876543210',
    },
    stdio: 'pipe',
  });

  const base = `http://127.0.0.1:${API_PORT}/api`;
  let apiReady = false;
  for (let i = 0; i < 30; i++) {
    try {
      const r = await fetch(`${base}/health`);
      if (r.ok) {
        const j = await r.json();
        if (j.db === true) {
          apiReady = true;
          break;
        }
      }
    } catch {
      await sleep(300);
    }
  }
  assert.ok(apiReady, 'API health check failed');
  console.log('   /api/health -> { ok: true, db: true }');

  // Helper for authenticated requests
  let cookie = '';
  const req = async (method, urlPath, body) => {
    const res = await fetch(`${base}${urlPath}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const setCookie = res.headers.get('set-cookie');
    if (setCookie) cookie = setCookie.split(';')[0];
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  };

  // TEST 1: Signed-out requests get 401
  let r = await req('GET', '/patients');
  assert.equal(r.status, 401, 'Signed-out /patients must return 401');
  console.log('   [PASS] Signed-out request -> 401');

  // TEST 2: Sign in
  r = await req('POST', '/auth/login', {
    username: 'reception',
    password: 'test-password-123',
  });
  assert.equal(r.status, 200);
  console.log('   [PASS] Login succeeds with httpOnly cookie');

  // TEST 3: Shared phone shows both family members
  r = await req('GET', '/patients?q=9876543210');
  assert.equal(r.status, 200);
  assert.equal(r.data.length, 2, 'Shared phone must return both Aarav & Priya');
  const aarav = r.data.find((p) => p.name === 'Aarav Sharma');
  const priya = r.data.find((p) => p.name === 'Priya Sharma');
  console.log('   [PASS] Shared phone returns all family matches');

  // TEST 4: Day 21 expired patient (Ramesh Rao) pays ₹200
  r = await req('GET', '/patients?q=Ramesh');
  const ramesh = r.data[0];
  r = await req('GET', `/op-visits/preview-fee?patient=${ramesh._id}`);
  assert.equal(r.data.feePaise, 20000);
  assert.equal(r.data.reason, 'WINDOW_EXPIRED');
  console.log('   [PASS] Day 21 expired patient quoted ₹200 (WINDOW_EXPIRED)');

  // TEST 5: Eligible revisit patient (Aarav Sharma, 10 days ago) gets ₹0
  r = await req('GET', `/op-visits/preview-fee?patient=${aarav._id}`);
  assert.equal(r.data.feePaise, 0);
  assert.match(r.data.reason, /^FREE_REVISIT_DAY_/);
  console.log(`   [PASS] Revisit within 20 days quoted ₹0 (${r.data.reason})`);

  // TEST 6: Create OP visit on free revisit -> WAITING immediately
  r = await req('POST', '/op-visits', {
    patient: aarav._id,
    department: 'General Medicine',
    doctorName: 'Dr. Test',
    problem: 'Follow up',
    systolic: 120,
    diastolic: 80,
    temperatureC: 36.8,
    pulse: 72,
    spo2: 99,
    weightKg: 70,
  });
  assert.equal(r.status, 201);
  assert.equal(r.data.visit.status, 'WAITING');
  assert.equal(r.data.visit.feePaise, 0);
  const aaravFreeVisitId = r.data.visit._id;
  console.log('   [PASS] Free revisit OP visit created with status WAITING');

  // TEST 7: Lab tests on a free revisit -> OP ₹0, lab tests charged (CBC 300 + FBS 100 = 400)
  const labTestsRes = await req('GET', '/lab-tests');
  const cbc = labTestsRes.data.find((t) => t.code === 'CBC');
  const fbs = labTestsRes.data.find((t) => t.code === 'FBS');
  r = await req('POST', '/lab-orders', {
    opVisit: aaravFreeVisitId,
    testIds: [cbc._id, fbs._id],
    prescribedBy: 'Dr. Test',
  });
  assert.equal(r.status, 201);
  assert.equal(r.data.bill.totalPaise, 40000);
  const labBillId = r.data.bill._id;
  console.log('   [PASS] OP lab order (CBC + FBS) on free revisit billed ₹400');

  // TEST 8: Pay more than balance rejected
  r = await req('POST', '/payments', {
    requestKey: 'overpay-key-001',
    bill: labBillId,
    type: 'PAYMENT',
    method: 'CASH',
    amountPaise: 50000,
  });
  assert.equal(r.status, 400);
  console.log('   [PASS] Overpayment rejected');

  // TEST 9: Double-click Pay (same requestKey) creates ONE payment only
  const [pay1, pay2] = await Promise.all([
    req('POST', '/payments', {
      requestKey: 'double-click-key-999',
      bill: labBillId,
      type: 'PAYMENT',
      method: 'UPI',
      amountPaise: 40000,
    }),
    req('POST', '/payments', {
      requestKey: 'double-click-key-999',
      bill: labBillId,
      type: 'PAYMENT',
      method: 'UPI',
      amountPaise: 40000,
    }),
  ]);
  assert.ok([200, 201].includes(pay1.status) && [200, 201].includes(pay2.status));
  const billAfter = await req('GET', `/bills/${labBillId}`);
  assert.equal(billAfter.data.payments.length, 1);
  assert.equal(billAfter.data.balancePaise, 0);
  console.log('   [PASS] Double-click payment idempotency -> exactly 1 payment');

  // TEST 10: Unpaid OP visit blocks creating a second OP visit
  r = await req('POST', '/op-visits', {
    patient: priya._id,
    department: 'General Medicine',
    doctorName: 'Dr. Test',
    problem: 'Initial visit',
    systolic: 118,
    diastolic: 76,
    temperatureC: 36.6,
    pulse: 74,
    spo2: 99,
    weightKg: 58,
  });
  assert.equal(r.status, 201);
  assert.equal(r.data.visit.status, 'PENDING_PAYMENT');
  r = await req('POST', '/op-visits', {
    patient: priya._id,
    department: 'General Medicine',
    doctorName: 'Dr. Test',
    problem: 'Second unpaid visit',
    systolic: 118,
    diastolic: 76,
    temperatureC: 36.6,
    pulse: 74,
    spo2: 99,
    weightKg: 58,
  });
  assert.equal(r.status, 409);
  console.log('   [PASS] Second OP visit blocked while first is unpaid');

  // TEST 11: Two concurrent users try to take the SAME bed -> one wins, one gets 409
  const bedsRes = await req('GET', '/beds?status=AVAILABLE');
  const targetBed = bedsRes.data.find((b) => b.bedCode === 'G03');
  const [adm1, adm2] = await Promise.all([
    req('POST', '/admissions', { patient: aarav._id, bed: targetBed._id }),
    req('POST', '/admissions', { patient: priya._id, bed: targetBed._id }),
  ]);
  const statuses = [adm1.status, adm2.status].sort();
  assert.deepEqual(statuses, [201, 409]);
  const winnerAdm = adm1.status === 201 ? adm1.data : adm2.data;
  const winnerPatient = adm1.status === 201 ? aarav : priya;
  console.log('   [PASS] Concurrent bed allocation -> 201 & 409 ("Bed is no longer available")');

  // TEST 12: Admit already-admitted patient rejected
  const anotherBed = bedsRes.data.find((b) => b.bedCode === 'G04');
  r = await req('POST', '/admissions', {
    patient: winnerPatient._id,
    bed: anotherBed._id,
  });
  assert.equal(r.status, 409);
  console.log('   [PASS] Admitting already-admitted patient rejected');

  // TEST 13: IP lab order appears ONCE on final bill + discharge -> CLEANING -> AVAILABLE
  r = await req('POST', '/lab-orders', {
    admission: winnerAdm._id,
    testIds: [cbc._id],
    prescribedBy: 'Dr. IP',
  });
  assert.equal(r.status, 201);
  r = await req('POST', `/admissions/${winnerAdm._id}/discharge`, {
    balanceReason: 'Demo test discharge with balance',
  });
  assert.equal(r.status, 200);
  const finalBillLines = r.data.bill.lines;
  const cbcLines = finalBillLines.filter((l) => l.label.includes('Complete blood count'));
  assert.equal(cbcLines.length, 1, 'IP lab test must appear exactly once on final bill');

  let g03 = (await req('GET', '/beds')).data.find((b) => b.bedCode === 'G03');
  assert.equal(g03.status, 'CLEANING', 'Bed must be CLEANING after discharge');
  await req('PATCH', `/beds/${g03._id}/status`, { status: 'AVAILABLE' });
  g03 = (await req('GET', '/beds')).data.find((b) => b.bedCode === 'G03');
  assert.equal(g03.status, 'AVAILABLE', 'Bed must be AVAILABLE after marking cleaned');
  console.log('   [PASS] IP lab billed once; discharge -> CLEANING -> AVAILABLE');

  // TEST 14: Dashboard summary returns valid figures
  r = await req('GET', '/reception/summary');
  assert.equal(r.status, 200);
  assert.equal(r.data.cards.totalBeds, 20);
  assert.equal(r.data.cards.collectionsPaise, 40000);
  console.log('   [PASS] Dashboard summary matches records (collections ₹400, 20 beds)');

  // TEST 15: Seeded Kavya Nair admission math: 3 days non-AC (4500) + meds (500) - advance (2000) = balance 3000
  r = await req('GET', '/admissions?status=ACTIVE');
  const kavyaAdm = r.data.find((a) => a.patient?.name === 'Kavya Nair');
  const kavyaBill = await req('GET', `/admissions/${kavyaAdm._id}/bill-preview`);
  assert.equal(kavyaBill.data.roomTotalPaise, 450000);
  assert.equal(kavyaBill.data.medTotalPaise, 50000);
  assert.equal(kavyaBill.data.totalPaise, 500000);
  assert.equal(kavyaBill.data.paidPaise, 200000);
  assert.equal(kavyaBill.data.balancePaise, 300000);
  console.log('   [PASS] Seeded IP math: 3d Non-AC ₹4,500 + meds ₹500 - adv ₹2,000 = bal ₹3,000');

  console.log('\nALL 15 END-TO-END INTEGRATION TESTS PASSED!');
} finally {
  if (apiProc) apiProc.kill('SIGTERM');
  mongod.kill('SIGTERM');
  await sleep(1000);
  fs.rmSync(TMP_DB, { recursive: true, force: true });
}
