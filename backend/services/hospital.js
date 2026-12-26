import mongoose from 'mongoose';
import * as M from '../models/index.js';
import {
  RATES,
  opFee,
  labLines,
  roomCharges,
  total,
  localDate,
  istDayRangeUtc,
  netPaidPaise,
} from '../rules/billing.js';

export const fail = (message, status = 409) =>
  Object.assign(new Error(message), { status });

async function tx(work) {
  let result;
  try {
    await mongoose.connection.transaction(async (s) => {
      result = await work(s);
    });
  } catch (err) {
    if (err?.code === 11000) {
      const key = Object.keys(err.keyPattern || {})[0] || '';
      if (key === 'patient') {
        throw fail('Patient already has an active admission', 409);
      }
      if (key === 'requestKey') {
        throw fail('Duplicate payment request detected', 409);
      }
      throw fail('Duplicate record conflict', 409);
    }
    throw err;
  }
  return result;
}

async function next(key, session) {
  const c = await M.Counter.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after', session }
  );
  return c.seq;
}

async function makeId(prefix, session, yearly = true) {
  const year = yearly ? localDate(new Date()).slice(0, 4) : null;
  const key = [prefix, year].filter(Boolean).join('-');
  const seq = await next(key, session);
  return `${key}-${String(seq).padStart(6, '0')}`;
}

async function getAnchorOpVisit(patientDbId, session = null) {
  const q = M.OpVisit.findOne({
    patient: patientDbId,
    feePaise: { $gt: 0 },
    status: { $in: ['WAITING', 'COMPLETED'] },
    refunded: { $ne: true },
  }).sort({ visitAt: -1 });
  if (session) q.session(session);
  return q;
}

export async function previewOpFee(patientDbId) {
  const patient = await M.Patient.findById(patientDbId).lean();
  if (!patient) throw fail('Patient not found', 404);
  const pending = await M.OpVisit.findOne({
    patient: patientDbId,
    status: 'PENDING_PAYMENT',
  })
    .select('opNumber visitAt feePaise')
    .lean();
  const anchor = await getAnchorOpVisit(patientDbId);
  const now = new Date();
  const { feePaise, reason } = opFee(anchor?.visitAt, now);
  return {
    feePaise,
    reason,
    anchorOpNumber: anchor?.opNumber ?? null,
    anchorVisitAt: anchor?.visitAt ?? null,
    visitAt: now,
    hasPending: Boolean(pending),
    pendingVisit: pending,
  };
}

export async function createPatient(data, userId) {
  return tx(async (session) => {
    const patientId = await makeId('SWP', session, false);
    const dob = data.dob ? new Date(data.dob) : undefined;
    let ageYears = data.ageYears;
    if (ageYears === undefined && dob) {
      const diffMs = Date.now() - dob.getTime();
      ageYears = Math.max(0, Math.floor(diffMs / (365.25 * 86400000)));
    }
    const [patient] = await M.Patient.create(
      [
        {
          patientId,
          name: data.name,
          phone: data.phone,
          dob,
          ageYears,
          gender: data.gender,
          address: data.address || '',
          bloodGroup: data.bloodGroup || 'Unknown',
          emergencyName: data.emergencyName || '',
          emergencyPhone: data.emergencyPhone || '',
        },
      ],
      { session }
    );
    await M.AuditLog.create(
      [{ user: userId, action: 'CREATE', recordType: 'Patient', recordId: patient.patientId }],
      { session }
    );
    return patient;
  });
}

export function createOpVisit(patientDbId, data, userId) {
  return tx(async (session) => {
    // Write to the patient first so two clicks cannot run side by side
    const patient = await M.Patient.findByIdAndUpdate(
      patientDbId,
      { $set: { updatedAt: new Date() } },
      { session }
    );
    if (!patient) throw fail('Patient not found', 404);

    const pending = await M.OpVisit.exists({
      patient: patientDbId,
      status: 'PENDING_PAYMENT',
    }).session(session);
    if (pending) {
      throw fail('Finish or cancel the unpaid OP visit first', 409);
    }

    const anchor = await getAnchorOpVisit(patientDbId, session);
    const visitAt = new Date(); // server time, never from browser
    const { feePaise, reason } = opFee(anchor?.visitAt, visitAt);

    const [visit] = await M.OpVisit.create(
      [
        {
          department: data.department,
          doctorName: data.doctorName,
          problem: data.problem,
          systolic: data.systolic,
          diastolic: data.diastolic,
          temperatureC: data.temperatureC,
          pulse: data.pulse,
          spo2: data.spo2,
          weightKg: data.weightKg,
          patient: patientDbId,
          opNumber: await makeId('SWOP', session),
          visitAt,
          token: await next(`TOKEN-${localDate(visitAt)}`, session),
          feePaise,
          feeReason: reason,
          status: feePaise ? 'PENDING_PAYMENT' : 'WAITING',
        },
      ],
      { session }
    );

    const [bill] = await M.Bill.create(
      [
        {
          billNumber: await makeId('SWB', session),
          patient: patientDbId,
          opVisit: visit._id,
          totalPaise: feePaise,
          lines: [
            {
              label:
                feePaise === 0
                  ? `OP registration (${reason.replaceAll('_', ' ')})`
                  : 'OP registration',
              qty: 1,
              ratePaise: feePaise,
              amountPaise: feePaise,
            },
          ],
        },
      ],
      { session }
    );

    await M.AuditLog.create(
      [
        {
          user: userId,
          action: 'CREATE',
          recordType: 'OpVisit',
          recordId: visit.opNumber,
        },
      ],
      { session }
    );

    return { visit, bill };
  });
}

export function cancelOpVisit(opVisitId, reason, userId) {
  return tx(async (session) => {
    const visit = await M.OpVisit.findById(opVisitId).session(session);
    if (!visit) throw fail('OP visit not found', 404);
    if (visit.status === 'CANCELLED') {
      throw fail('OP visit is already cancelled', 409);
    }
    if (visit.status === 'COMPLETED') {
      throw fail('Completed visit cannot be cancelled', 409);
    }

    const bill = await M.Bill.findOne({
      opVisit: visit._id,
      labOrder: { $exists: false },
    }).session(session);
    const payments = bill
      ? await M.Payment.find({ bill: bill._id }).session(session)
      : [];
    const paidPaise = netPaidPaise(payments);

    visit.status = 'CANCELLED';
    visit.cancelReason = reason;
    await visit.save({ session });

    await M.AuditLog.create(
      [
        {
          user: userId,
          action: 'CANCEL',
          recordType: 'OpVisit',
          recordId: visit.opNumber,
          reason,
        },
      ],
      { session }
    );

    return {
      visit,
      billId: bill?._id ?? null,
      needsRefund: paidPaise > 0,
      paidPaise,
    };
  });
}

export function admitPatient(patientDbId, bedDbId, meta, userId) {
  return tx(async (session) => {
    const patient = await M.Patient.findById(patientDbId).session(session);
    if (!patient) throw fail('Patient not found', 404);

    const existingActive = await M.Admission.exists({
      patient: patientDbId,
      status: 'ACTIVE',
    }).session(session);
    if (existingActive) {
      throw fail('Patient already has an active admission', 409);
    }

    // Succeeds only if the bed is still AVAILABLE at this instant
    const bed = await M.Bed.findOneAndUpdate(
      { _id: bedDbId, status: 'AVAILABLE' },
      { status: 'OCCUPIED' },
      { returnDocument: 'after', session }
    );
    if (!bed) throw fail('Bed is no longer available', 409);

    const now = new Date();
    const [adm] = await M.Admission.create(
      [
        {
          ipNumber: await makeId('SWIP', session),
          patient: patientDbId,
          admittedAt: now,
          doctorName: meta?.doctorName || '',
          reason: meta?.reason || '',
          stays: [
            {
              from: now,
              bed: bed._id,
              bedCode: bed.bedCode,
              roomType: bed.roomType,
              ratePaise: RATES[bed.roomType],
            },
          ],
        },
      ],
      { session }
    );

    await M.AuditLog.create(
      [
        {
          user: userId,
          action: 'ADMIT',
          recordType: 'Admission',
          recordId: adm.ipNumber,
          reason: `Assigned bed ${bed.bedCode}`,
        },
      ],
      { session }
    );
    return adm;
  });
}

export function transferBed(admissionId, newBedId, reason, userId) {
  return tx(async (session) => {
    const adm = await M.Admission.findOneAndUpdate(
      { _id: admissionId, status: 'ACTIVE' },
      { $set: { updatedAt: new Date() } },
      { session }
    );
    if (!adm) throw fail('Active admission not found', 404);

    const currentStay = adm.stays[adm.stays.length - 1];
    if (String(currentStay.bed) === String(newBedId)) {
      throw fail('Patient is already in this bed', 400);
    }

    const newBed = await M.Bed.findOneAndUpdate(
      { _id: newBedId, status: 'AVAILABLE' },
      { status: 'OCCUPIED' },
      { returnDocument: 'after', session }
    );
    if (!newBed) throw fail('Target bed is no longer available', 409);

    // Vacated bed goes to CLEANING
    await M.Bed.findByIdAndUpdate(
      currentStay.bed,
      { status: 'CLEANING' },
      { session }
    );

    const now = new Date();
    adm.stays.push({
      from: now,
      bed: newBed._id,
      bedCode: newBed.bedCode,
      roomType: newBed.roomType,
      ratePaise: RATES[newBed.roomType],
    });
    await adm.save({ session });

    await M.AuditLog.create(
      [
        {
          user: userId,
          action: 'TRANSFER',
          recordType: 'Admission',
          recordId: adm.ipNumber,
          reason: `${currentStay.bedCode} -> ${newBed.bedCode}: ${reason}`,
        },
      ],
      { session }
    );
    return adm;
  });
}

export function addMedication(admissionId, data, userId) {
  return tx(async (session) => {
    const adm = await M.Admission.findOneAndUpdate(
      { _id: admissionId, status: 'ACTIVE' },
      { $set: { updatedAt: new Date() } },
      { session }
    );
    if (!adm) throw fail('Active admission not found', 404);

    const [entry] = await M.MedEntry.create(
      [
        {
          admission: adm._id,
          date: data.date || localDate(new Date()),
          medicine: data.medicine,
          dose: data.dose || '',
          frequency: data.frequency || '',
          quantity: data.quantity,
          amountPaise: data.amountPaise,
          recordedBy: userId,
        },
      ],
      { session }
    );

    await M.AuditLog.create(
      [
        {
          user: userId,
          action: 'ADD_MED',
          recordType: 'MedEntry',
          recordId: String(entry._id),
          reason: `${adm.ipNumber}: ${entry.medicine}`,
        },
      ],
      { session }
    );
    return entry;
  });
}

export function voidMedication(admissionId, medId, reason, userId) {
  return tx(async (session) => {
    const adm = await M.Admission.findOne({
      _id: admissionId,
      status: 'ACTIVE',
    }).session(session);
    if (!adm) {
      throw fail('Cannot void medication after discharge', 409);
    }

    const entry = await M.MedEntry.findOne({
      _id: medId,
      admission: admissionId,
    }).session(session);
    if (!entry) throw fail('Medication entry not found', 404);
    if (entry.voided) throw fail('Entry is already voided', 409);

    entry.voided = true;
    entry.voidReason = reason;
    await entry.save({ session });

    await M.AuditLog.create(
      [
        {
          user: userId,
          action: 'VOID_MED',
          recordType: 'MedEntry',
          recordId: String(entry._id),
          reason,
        },
      ],
      { session }
    );
    return entry;
  });
}

export function createLabOrder(
  { opVisit, admission, testIds, prescribedBy },
  userId
) {
  return tx(async (session) => {
    if (!opVisit === !admission) {
      throw fail('Choose an OP visit or active admission', 400);
    }
    if (!prescribedBy?.trim()) {
      throw fail('Enter the prescribing doctor', 400);
    }
    const parent = opVisit
      ? await M.OpVisit.findOne({
          _id: opVisit,
          status: { $ne: 'CANCELLED' },
        }).session(session)
      : await M.Admission.findOneAndUpdate(
          { _id: admission, status: 'ACTIVE' },
          { $set: { updatedAt: new Date() } },
          { session }
        );
    if (!parent) throw fail('Visit or admission is not open', 409);

    const ids = [...new Set(testIds)];
    const tests = await M.LabTest.find({
      _id: { $in: ids },
      active: true,
    }).session(session);
    if (!ids.length || tests.length !== ids.length) {
      throw fail('Select valid active lab tests', 400);
    }

    const lines = labLines(tests);
    const totalPaise = total(lines);
    const [order] = await M.LabOrder.create(
      [
        {
          labNumber: await makeId('SWLAB', session),
          patient: parent.patient,
          opVisit: opVisit || undefined,
          admission: admission || undefined,
          prescribedBy: prescribedBy.trim(),
          lines,
          totalPaise,
          status: opVisit ? 'PENDING_PAYMENT' : 'ON_IP_BILL',
        },
      ],
      { session }
    );

    let bill = null;
    if (opVisit) {
      [bill] = await M.Bill.create(
        [
          {
            billNumber: await makeId('SWB', session),
            patient: parent.patient,
            opVisit,
            labOrder: order._id,
            lines,
            totalPaise,
          },
        ],
        { session }
      );
    }

    await M.AuditLog.create(
      [
        {
          user: userId,
          action: 'CREATE',
          recordType: 'LabOrder',
          recordId: order.labNumber,
        },
      ],
      { session }
    );
    return { order, bill };
  });
}

export function cancelLabOrder(labOrderId, reason, userId) {
  return tx(async (session) => {
    const order = await M.LabOrder.findById(labOrderId).session(session);
    if (!order) throw fail('Lab order not found', 404);
    if (['SAMPLE_COLLECTED', 'REPORTED'].includes(order.status)) {
      throw fail('Cannot cancel after sample is taken', 409);
    }
    if (order.status === 'CANCELLED') {
      throw fail('Lab order is already cancelled', 409);
    }
    if (order.admission) {
      const adm = await M.Admission.findById(order.admission).session(session);
      if (adm && adm.status !== 'ACTIVE') {
        throw fail('Cannot cancel lab order after IP discharge', 409);
      }
    }

    const bill = await M.Bill.findOne({ labOrder: order._id }).session(session);
    const payments = bill
      ? await M.Payment.find({ bill: bill._id }).session(session)
      : [];
    const paidPaise = netPaidPaise(payments);

    order.status = 'CANCELLED';
    order.cancelReason = reason;
    await order.save({ session });

    await M.AuditLog.create(
      [
        {
          user: userId,
          action: 'CANCEL',
          recordType: 'LabOrder',
          recordId: order.labNumber,
          reason,
        },
      ],
      { session }
    );

    return {
      order,
      billId: bill?._id ?? null,
      needsRefund: paidPaise > 0,
      paidPaise,
    };
  });
}

export async function computeAdmissionBill(admissionId, until = new Date(), session = null) {
  const qAdm = M.Admission.findById(admissionId).populate('patient');
  if (session) qAdm.session(session);
  const adm = await qAdm.lean();
  if (!adm) throw fail('Admission not found', 404);

  const effectiveUntil = adm.dischargedAt || until;
  const rLines = roomCharges(adm.stays, effectiveUntil);

  const qMeds = M.MedEntry.find({ admission: adm._id }).sort({ date: 1, createdAt: 1 });
  if (session) qMeds.session(session);
  const medEntries = await qMeds.lean();
  const activeMeds = medEntries.filter((m) => !m.voided);
  const mLines = activeMeds.map((m) => ({
    label: `Med: ${m.medicine}${m.dose ? ` (${m.dose})` : ''} · ${m.date}`,
    qty: m.quantity,
    ratePaise: Math.round(m.amountPaise / Math.max(1, m.quantity)),
    amountPaise: m.amountPaise,
  }));

  const qLabs = M.LabOrder.find({
    admission: adm._id,
    status: { $ne: 'CANCELLED' },
  }).sort({ createdAt: 1 });
  if (session) qLabs.session(session);
  const labOrders = await qLabs.lean();
  const lLines = labOrders.flatMap((o) =>
    o.lines.map((l) => ({
      label: `${l.label} (${o.labNumber})`,
      qty: l.qty,
      ratePaise: l.ratePaise,
      amountPaise: l.amountPaise,
    }))
  );

  const qBill = M.Bill.findOne({ admission: adm._id });
  if (session) qBill.session(session);
  const finalBill = await qBill.lean();

  const lines = finalBill ? finalBill.lines : [...rLines, ...mLines, ...lLines];
  const totalPaise = finalBill ? finalBill.totalPaise : total(lines);

  const paymentFilter = finalBill
    ? { $or: [{ admission: adm._id }, { bill: finalBill._id }] }
    : { admission: adm._id };
  const qPays = M.Payment.find(paymentFilter).sort({ createdAt: 1 });
  if (session) qPays.session(session);
  const payments = await qPays.lean();

  const paidPaise = netPaidPaise(payments);
  const balancePaise = Math.max(0, totalPaise - paidPaise);

  return {
    admission: adm,
    until: effectiveUntil,
    roomLines: rLines,
    medLines: mLines,
    labLines: lLines,
    lines,
    roomTotalPaise: total(rLines),
    medTotalPaise: total(mLines),
    labTotalPaise: total(lLines),
    totalPaise,
    paidPaise,
    balancePaise,
    payments,
    medEntries,
    labOrders,
    finalBill,
  };
}

export function dischargePatient(admissionId, { balanceReason, payment }, userId) {
  return tx(async (session) => {
    const adm = await M.Admission.findOneAndUpdate(
      { _id: admissionId, status: 'ACTIVE' },
      { $set: { updatedAt: new Date() } },
      { session }
    );
    if (!adm) throw fail('Active admission not found', 404);

    const now = new Date();
    const preview = await computeAdmissionBill(adm._id, now, session);

    let extraPaid = 0;
    if (payment) {
      const existingPay = await M.Payment.findOne({
        requestKey: payment.requestKey,
      }).session(session);
      if (!existingPay) {
        if (payment.amountPaise > preview.balancePaise) {
          throw fail('Payment exceeds remaining balance', 400);
        }
        extraPaid = payment.amountPaise;
      }
    }

    const remainingBalance = Math.max(0, preview.balancePaise - extraPaid);
    if (remainingBalance > 0 && !balanceReason?.trim()) {
      throw fail('Record a reason when discharging with a balance', 400);
    }

    const [finalBill] = await M.Bill.create(
      [
        {
          billNumber: await makeId('SWB', session),
          patient: adm.patient,
          admission: adm._id,
          lines: preview.lines,
          totalPaise: preview.totalPaise,
          balanceReason: remainingBalance > 0 ? balanceReason.trim() : '',
        },
      ],
      { session }
    );

    let createdPayment = null;
    if (payment) {
      const existingPay = await M.Payment.findOne({
        requestKey: payment.requestKey,
      }).session(session);
      if (existingPay) {
        createdPayment = existingPay;
      } else {
        [createdPayment] = await M.Payment.create(
          [
            {
              paymentNumber: await makeId('SWPAY', session),
              requestKey: payment.requestKey,
              patient: adm.patient,
              bill: finalBill._id,
              admission: adm._id,
              type: 'PAYMENT',
              method: payment.method,
              amountPaise: payment.amountPaise,
              demo: true,
              receivedBy: userId,
            },
          ],
          { session }
        );
      }
    }

    adm.status = 'DISCHARGED';
    adm.dischargedAt = now;
    adm.balanceReason = remainingBalance > 0 ? balanceReason.trim() : '';
    await adm.save({ session });

    // Current bed -> CLEANING
    const lastStay = adm.stays[adm.stays.length - 1];
    if (lastStay?.bed) {
      await M.Bed.findByIdAndUpdate(
        lastStay.bed,
        { status: 'CLEANING' },
        { session }
      );
    }

    await M.AuditLog.create(
      [
        {
          user: userId,
          action: 'DISCHARGE',
          recordType: 'Admission',
          recordId: adm.ipNumber,
          reason:
            remainingBalance > 0
              ? `Discharged with balance ₹${(remainingBalance / 100).toFixed(2)}: ${balanceReason}`
              : 'Settled in full',
        },
      ],
      { session }
    );

    return {
      admission: adm,
      bill: finalBill,
      payment: createdPayment,
      balancePaise: remainingBalance,
    };
  });
}

export async function recordPayment(data, userId) {
  // Fast idempotency check before opening transaction
  const existing = await M.Payment.findOne({ requestKey: data.requestKey }).lean();
  if (existing) {
    return { payment: existing, duplicate: true };
  }

  return tx(async (session) => {
    const dup = await M.Payment.findOne({ requestKey: data.requestKey }).session(
      session
    );
    if (dup) {
      return { payment: dup, duplicate: true };
    }

    if (data.bill) {
      const bill = await M.Bill.findById(data.bill).session(session);
      if (!bill) throw fail('Bill not found', 404);

      // Lock patient doc to prevent concurrent overpayments on the same bill
      await M.Patient.findByIdAndUpdate(
        bill.patient,
        { $set: { updatedAt: new Date() } },
        { session }
      );

      const payFilter = bill.admission
        ? { $or: [{ bill: bill._id }, { admission: bill.admission }] }
        : { bill: bill._id };
      const existingPays = await M.Payment.find(payFilter).session(session);
      const paid = netPaidPaise(existingPays);
      const balance = Math.max(0, bill.totalPaise - paid);

      if (data.type === 'PAYMENT') {
        if (data.amountPaise > balance) {
          throw fail('Payment exceeds remaining balance', 400);
        }
      } else if (data.type === 'REFUND') {
        if (data.amountPaise > paid) {
          throw fail('Refund exceeds paid amount', 400);
        }
      }

      const [payment] = await M.Payment.create(
        [
          {
            paymentNumber: await makeId('SWPAY', session),
            requestKey: data.requestKey,
            patient: bill.patient,
            bill: bill._id,
            opVisit: bill.opVisit,
            admission: bill.admission,
            labOrder: bill.labOrder,
            type: data.type,
            method: data.method,
            amountPaise: data.amountPaise,
            demo: true,
            reason: data.reason || '',
            receivedBy: userId,
          },
        ],
        { session }
      );

      const newPaid =
        paid + (data.type === 'REFUND' ? -data.amountPaise : data.amountPaise);

      // Update parent OP visit or lab order status
      if (data.type === 'PAYMENT' && newPaid >= bill.totalPaise) {
        if (bill.labOrder) {
          await M.LabOrder.findOneAndUpdate(
            { _id: bill.labOrder, status: 'PENDING_PAYMENT' },
            { status: 'PAID' },
            { session }
          );
        } else if (bill.opVisit) {
          await M.OpVisit.findOneAndUpdate(
            { _id: bill.opVisit, status: 'PENDING_PAYMENT' },
            { status: 'WAITING' },
            { session }
          );
        }
      }

      if (data.type === 'REFUND' && newPaid <= 0) {
        if (bill.opVisit && !bill.labOrder) {
          await M.OpVisit.findByIdAndUpdate(
            bill.opVisit,
            { refunded: true },
            { session }
          );
        }
      }

      await M.AuditLog.create(
        [
          {
            user: userId,
            action: data.type,
            recordType: 'Payment',
            recordId: payment.paymentNumber,
            reason: data.reason || `${data.method} on ${bill.billNumber}`,
          },
        ],
        { session }
      );

      return { payment, duplicate: false };
    }

    // Advance payment linked to an active admission (no final bill yet)
    const adm = await M.Admission.findOneAndUpdate(
      { _id: data.admission, status: 'ACTIVE' },
      { $set: { updatedAt: new Date() } },
      { session }
    );
    if (!adm) throw fail('Active admission not found', 404);

    const preview = await computeAdmissionBill(adm._id, new Date(), session);
    if (data.type === 'PAYMENT' && data.amountPaise > preview.balancePaise) {
      throw fail('Payment exceeds running balance', 400);
    }
    if (data.type === 'REFUND' && data.amountPaise > preview.paidPaise) {
      throw fail('Refund exceeds paid amount', 400);
    }

    const [payment] = await M.Payment.create(
      [
        {
          paymentNumber: await makeId('SWPAY', session),
          requestKey: data.requestKey,
          patient: adm.patient,
          admission: adm._id,
          type: data.type,
          method: data.method,
          amountPaise: data.amountPaise,
          demo: true,
          reason: data.reason || 'IP advance payment',
          receivedBy: userId,
        },
      ],
      { session }
    );

    await M.AuditLog.create(
      [
        {
          user: userId,
          action: data.type,
          recordType: 'Payment',
          recordId: payment.paymentNumber,
          reason: data.reason || `${data.method} advance on ${adm.ipNumber}`,
        },
      ],
      { session }
    );

    return { payment, duplicate: false };
  });
}

export async function getBillDetails(billId) {
  const bill = await M.Bill.findById(billId)
    .populate('patient')
    .populate('opVisit')
    .populate('admission')
    .populate('labOrder')
    .lean();
  if (!bill) throw fail('Bill not found', 404);

  const payFilter = bill.admission
    ? { $or: [{ bill: bill._id }, { admission: bill.admission._id }] }
    : { bill: bill._id };
  const payments = await M.Payment.find(payFilter)
    .populate('receivedBy', 'username role')
    .sort({ createdAt: 1 })
    .lean();

  const paidPaise = netPaidPaise(payments);
  const balancePaise = Math.max(0, bill.totalPaise - paidPaise);

  return {
    bill,
    payments,
    paidPaise,
    balancePaise,
    status:
      bill.totalPaise === 0
        ? 'ZERO_CHARGE'
        : balancePaise === 0
          ? 'PAID'
          : paidPaise > 0
            ? 'PARTIAL'
            : 'UNPAID',
  };
}

export async function getReceptionSummary() {
  const todayStr = localDate();
  const { start, end } = istDayRangeUtc(todayStr);

  const [
    todayOpVisits,
    todayAdmissionsCount,
    activeAdmissions,
    beds,
    todayPayments,
    allBills,
    allPayments,
    recentLogs,
    recentOpVisits14d,
  ] = await Promise.all([
    M.OpVisit.find({
      visitAt: { $gte: start, $lt: end },
      status: { $ne: 'CANCELLED' },
    })
      .populate('patient', 'patientId name phone ageYears gender')
      .sort({ token: 1 })
      .lean(),
    M.Admission.countDocuments({
      admittedAt: { $gte: start, $lt: end },
      status: { $ne: 'CANCELLED' },
    }),
    M.Admission.find({ status: 'ACTIVE' })
      .populate('patient', 'patientId name phone ageYears gender')
      .lean(),
    M.Bed.find().sort({ bedCode: 1 }).lean(),
    M.Payment.find({ createdAt: { $gte: start, $lt: end } }).lean(),
    M.Bill.find().lean(),
    M.Payment.find().lean(),
    M.AuditLog.find()
      .populate('user', 'username')
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
    M.OpVisit.find({
      visitAt: { $gte: new Date(start.getTime() - 13 * 86400000), $lt: end },
      status: { $ne: 'CANCELLED' },
    })
      .select('visitAt')
      .lean(),
  ]);

  // Split today's OP visits into new vs revisit by whether patient had an earlier visit
  const newPatientsToday = todayOpVisits.filter(
    (v) => v.feeReason === 'NEW'
  ).length;
  const revisitsToday = todayOpVisits.length - newPatientsToday;
  const completedToday = todayOpVisits.filter((v) => v.status === 'COMPLETED').length;
  const pendingOpToday = todayOpVisits.filter((v) => v.status === 'PENDING_PAYMENT').length;
  const waitingToday = todayOpVisits.filter((v) => v.status === 'WAITING').length;

  // Build 7-day rolling OP overview: last 7 IST days vs previous 7 IST days
  const countByDate = new Map();
  for (const v of recentOpVisits14d) {
    const dStr = localDate(v.visitAt);
    countByDate.set(dStr, (countByDate.get(dStr) || 0) + 1);
  }
  const dayLabelFmt = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
  });
  const weeklyOp = [];
  for (let i = 6; i >= 0; i--) {
    const curStart = new Date(start.getTime() - i * 86400000);
    const prevStart = new Date(start.getTime() - (i + 7) * 86400000);
    const curKey = localDate(curStart);
    const prevKey = localDate(prevStart);
    weeklyOp.push({
      date: curKey,
      label: dayLabelFmt.format(curStart),
      thisWeek: countByDate.get(curKey) || 0,
      lastWeek: countByDate.get(prevKey) || 0,
    });
  }

  const bedCounts = {
    AVAILABLE: 0,
    OCCUPIED: 0,
    CLEANING: 0,
    MAINTENANCE: 0,
  };
  for (const b of beds) {
    bedCounts[b.status] = (bedCounts[b.status] || 0) + 1;
  }

  const collectionsPaise = netPaidPaise(todayPayments);

  // Unpaid issued bills
  const paysByBill = new Map();
  const paysByAdmission = new Map();
  for (const p of allPayments) {
    if (p.bill) {
      const k = String(p.bill);
      if (!paysByBill.has(k)) paysByBill.set(k, []);
      paysByBill.get(k).push(p);
    }
    if (p.admission) {
      const k = String(p.admission);
      if (!paysByAdmission.has(k)) paysByAdmission.set(k, []);
      paysByAdmission.get(k).push(p);
    }
  }

  let unpaidIssuedPaise = 0;
  for (const bill of allBills) {
    let related = paysByBill.get(String(bill._id)) || [];
    if (bill.admission) {
      const seen = new Set(related.map((p) => String(p._id)));
      for (const p of paysByAdmission.get(String(bill.admission)) || []) {
        if (!seen.has(String(p._id))) related.push(p);
      }
    }
    const bal = Math.max(0, bill.totalPaise - netPaidPaise(related));
    unpaidIssuedPaise += bal;
  }

  // Running IP charges minus advances
  let runningIpPendingPaise = 0;
  const now = new Date();
  for (const adm of activeAdmissions) {
    const preview = await computeAdmissionBill(adm._id, now);
    runningIpPendingPaise += preview.balancePaise;
  }

  // Attach billId & balance to today's OP visits for quick action buttons
  const opBillMap = new Map();
  for (const b of allBills) {
    if (b.opVisit && !b.labOrder) {
      opBillMap.set(String(b.opVisit), b);
    }
  }

  const queue = todayOpVisits.map((v) => {
    const b = opBillMap.get(String(v._id));
    return {
      ...v,
      billId: b?._id ?? null,
      billNumber: b?.billNumber ?? null,
    };
  });

  return {
    date: todayStr,
    cards: {
      opVisitsToday: todayOpVisits.length,
      newPatientsToday,
      revisitsToday,
      completedToday,
      pendingOpToday,
      waitingToday,
      ipAdmissionsToday: todayAdmissionsCount,
      admittedNow: activeAdmissions.length,
      beds: bedCounts,
      totalBeds: beds.length,
      collectionsPaise,
      pendingPaise: unpaidIssuedPaise + runningIpPendingPaise,
      unpaidIssuedPaise,
      runningIpPendingPaise,
    },
    weeklyOp,
    recentActivities: recentLogs.map((l) => ({
      _id: l._id,
      action: l.action,
      recordType: l.recordType,
      recordId: l.recordId,
      reason: l.reason || '',
      username: l.user?.username || 'system',
      createdAt: l.createdAt,
    })),
    queue,
    nextWaiting: queue.find((v) => v.status === 'WAITING') || null,
    activeAdmissions: activeAdmissions.map((a) => ({
      _id: a._id,
      ipNumber: a.ipNumber,
      patient: a.patient,
      admittedAt: a.admittedAt,
      currentBed: a.stays[a.stays.length - 1] || null,
    })),
  };
}
