import express from 'express';
import mongoose from 'mongoose';
import * as M from '../models/index.js';
import * as S from '../services/hospital.js';
import { netPaidPaise, RATES } from '../rules/billing.js';
import {
  validate,
  createPatientSchema,
  createOpVisitSchema,
  cancelSchema,
  bedStatusSchema,
  admitSchema,
  transferSchema,
  medicationSchema,
  voidMedSchema,
  dischargeSchema,
  labOrderSchema,
  paymentSchema,
} from '../utils/validation.js';

const router = express.Router();

const isValidId = (id) => mongoose.isValidObjectId(id);

function assertId(id, label = 'ID') {
  if (!isValidId(id)) {
    throw S.fail(`Invalid ${label}`, 400);
  }
}

// Wrap async route handlers cleanly (Express 5 handles promises too, this ensures safety)
const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// ---------- Dashboard ----------
router.get(
  '/reception/summary',
  wrap(async (req, res) => {
    const summary = await S.getReceptionSummary();
    res.json(summary);
  })
);

// ---------- Patients ----------
router.get(
  '/patients',
  wrap(async (req, res) => {
    const q = String(req.query.q || '').trim();
    let filter = {};
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter = {
        $or: [{ patientId: regex }, { phone: regex }, { name: regex }],
      };
    }
    const patients = await M.Patient.find(filter)
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json(patients);
  })
);

router.post(
  '/patients',
  validate(createPatientSchema),
  wrap(async (req, res) => {
    const patient = await S.createPatient(req.body, req.user.id);
    res.status(201).json(patient);
  })
);

router.get(
  '/patients/:id',
  wrap(async (req, res) => {
    assertId(req.params.id, 'patient ID');
    const patient = await M.Patient.findById(req.params.id).lean();
    if (!patient) throw S.fail('Patient not found', 404);

    const [opVisits, admissions, labOrders, bills, payments, feePreview] =
      await Promise.all([
        M.OpVisit.find({ patient: patient._id }).sort({ visitAt: -1 }).lean(),
        M.Admission.find({ patient: patient._id }).sort({ admittedAt: -1 }).lean(),
        M.LabOrder.find({ patient: patient._id }).sort({ createdAt: -1 }).lean(),
        M.Bill.find({ patient: patient._id }).sort({ createdAt: -1 }).lean(),
        M.Payment.find({ patient: patient._id }).sort({ createdAt: -1 }).lean(),
        S.previewOpFee(patient._id),
      ]);

    // Compute paid/balance for each bill
    const paysByBill = new Map();
    const paysByAdm = new Map();
    for (const p of payments) {
      if (p.bill) {
        const k = String(p.bill);
        if (!paysByBill.has(k)) paysByBill.set(k, []);
        paysByBill.get(k).push(p);
      }
      if (p.admission) {
        const k = String(p.admission);
        if (!paysByAdm.has(k)) paysByAdm.set(k, []);
        paysByAdm.get(k).push(p);
      }
    }

    const enrichedBills = bills.map((b) => {
      let rel = paysByBill.get(String(b._id)) || [];
      if (b.admission) {
        const seen = new Set(rel.map((p) => String(p._id)));
        for (const p of paysByAdm.get(String(b.admission)) || []) {
          if (!seen.has(String(p._id))) rel.push(p);
        }
      }
      const paidPaise = netPaidPaise(rel);
      const balancePaise = Math.max(0, b.totalPaise - paidPaise);
      return {
        ...b,
        paidPaise,
        balancePaise,
        status:
          b.totalPaise === 0
            ? 'ZERO_CHARGE'
            : balancePaise === 0
              ? 'PAID'
              : paidPaise > 0
                ? 'PARTIAL'
                : 'UNPAID',
      };
    });

    res.json({
      patient,
      opVisits,
      admissions,
      labOrders,
      bills: enrichedBills,
      payments,
      feePreview,
    });
  })
);

// ---------- OP Visits ----------
router.get(
  '/op-visits/preview-fee',
  wrap(async (req, res) => {
    const patientId = String(req.query.patient || '');
    assertId(patientId, 'patient ID');
    const preview = await S.previewOpFee(patientId);
    res.json(preview);
  })
);

router.get(
  '/op-visits',
  wrap(async (req, res) => {
    const filter = {};
    if (req.query.patient && isValidId(req.query.patient)) {
      filter.patient = req.query.patient;
    }
    if (req.query.status) {
      filter.status = String(req.query.status);
    }
    const visits = await M.OpVisit.find(filter)
      .populate('patient', 'patientId name phone ageYears gender')
      .sort({ visitAt: -1 })
      .limit(100)
      .lean();
    res.json(visits);
  })
);

router.post(
  '/op-visits',
  validate(createOpVisitSchema),
  wrap(async (req, res) => {
    const { patient, ...data } = req.body;
    const result = await S.createOpVisit(patient, data, req.user.id);
    res.status(201).json(result);
  })
);

router.post(
  '/op-visits/:id/cancel',
  validate(cancelSchema),
  wrap(async (req, res) => {
    assertId(req.params.id, 'OP visit ID');
    const result = await S.cancelOpVisit(
      req.params.id,
      req.body.reason,
      req.user.id
    );
    res.json(result);
  })
);

router.post(
  '/op-visits/:id/complete',
  wrap(async (req, res) => {
    assertId(req.params.id, 'OP visit ID');
    const visit = await M.OpVisit.findOneAndUpdate(
      { _id: req.params.id, status: 'WAITING' },
      { status: 'COMPLETED' },
      { returnDocument: 'after' }
    );
    if (!visit) throw S.fail('Only WAITING visits can be marked completed', 409);
    await M.AuditLog.create({
      user: req.user.id,
      action: 'COMPLETE',
      recordType: 'OpVisit',
      recordId: visit.opNumber,
    });
    res.json(visit);
  })
);

// ---------- Beds ----------
router.get(
  '/beds',
  wrap(async (req, res) => {
    const filter = {};
    if (req.query.roomType) filter.roomType = String(req.query.roomType);
    if (req.query.floor) filter.floor = String(req.query.floor);
    if (req.query.status) filter.status = String(req.query.status);

    const [beds, activeAdmissions] = await Promise.all([
      M.Bed.find(filter).sort({ bedCode: 1 }).lean(),
      M.Admission.find({ status: 'ACTIVE' })
        .populate('patient', 'patientId name phone ageYears gender')
        .lean(),
    ]);

    const occupantByBed = new Map();
    for (const adm of activeAdmissions) {
      const stay = adm.stays[adm.stays.length - 1];
      if (stay?.bed) {
        occupantByBed.set(String(stay.bed), {
          admissionId: adm._id,
          ipNumber: adm.ipNumber,
          patient: adm.patient,
          admittedAt: adm.admittedAt,
        });
      }
    }

    res.json(
      beds.map((b) => ({
        ...b,
        ratePaise: RATES[b.roomType],
        occupant: occupantByBed.get(String(b._id)) ?? null,
      }))
    );
  })
);

router.patch(
  '/beds/:id/status',
  validate(bedStatusSchema),
  wrap(async (req, res) => {
    assertId(req.params.id, 'bed ID');
    const bed = await M.Bed.findById(req.params.id);
    if (!bed) throw S.fail('Bed not found', 404);
    if (bed.status === 'OCCUPIED') {
      throw S.fail('Cannot change status of an occupied bed directly. Discharge or transfer the patient first.', 409);
    }
    const prev = bed.status;
    bed.status = req.body.status;
    await bed.save();
    await M.AuditLog.create({
      user: req.user.id,
      action: 'BED_STATUS',
      recordType: 'Bed',
      recordId: bed.bedCode,
      reason: req.body.reason || `${prev} -> ${bed.status}`,
    });
    res.json({ ...bed.toObject(), ratePaise: RATES[bed.roomType] });
  })
);

// ---------- Admissions ----------
router.get(
  '/admissions',
  wrap(async (req, res) => {
    const filter = {};
    if (req.query.status) filter.status = String(req.query.status);
    const list = await M.Admission.find(filter)
      .populate('patient', 'patientId name phone ageYears gender')
      .sort({ admittedAt: -1 })
      .limit(100)
      .lean();
    res.json(list);
  })
);

router.post(
  '/admissions',
  validate(admitSchema),
  wrap(async (req, res) => {
    const adm = await S.admitPatient(
      req.body.patient,
      req.body.bed,
      { doctorName: req.body.doctorName, reason: req.body.reason },
      req.user.id
    );
    res.status(201).json(adm);
  })
);

router.get(
  '/admissions/:id',
  wrap(async (req, res) => {
    assertId(req.params.id, 'admission ID');
    const data = await S.computeAdmissionBill(req.params.id, new Date());
    res.json(data);
  })
);

router.post(
  '/admissions/:id/transfer',
  validate(transferSchema),
  wrap(async (req, res) => {
    assertId(req.params.id, 'admission ID');
    const adm = await S.transferBed(
      req.params.id,
      req.body.bed,
      req.body.reason,
      req.user.id
    );
    res.json(adm);
  })
);

router.post(
  '/admissions/:id/medications',
  validate(medicationSchema),
  wrap(async (req, res) => {
    assertId(req.params.id, 'admission ID');
    const entry = await S.addMedication(req.params.id, req.body, req.user.id);
    res.status(201).json(entry);
  })
);

router.post(
  '/admissions/:id/medications/:medId/void',
  validate(voidMedSchema),
  wrap(async (req, res) => {
    assertId(req.params.id, 'admission ID');
    assertId(req.params.medId, 'medication entry ID');
    const entry = await S.voidMedication(
      req.params.id,
      req.params.medId,
      req.body.reason,
      req.user.id
    );
    res.json(entry);
  })
);

router.get(
  '/admissions/:id/bill-preview',
  wrap(async (req, res) => {
    assertId(req.params.id, 'admission ID');
    const preview = await S.computeAdmissionBill(req.params.id, new Date());
    res.json(preview);
  })
);

router.post(
  '/admissions/:id/discharge',
  validate(dischargeSchema),
  wrap(async (req, res) => {
    assertId(req.params.id, 'admission ID');
    const result = await S.dischargePatient(
      req.params.id,
      req.body,
      req.user.id
    );
    res.json(result);
  })
);

// ---------- Lab Tests & Orders ----------
router.get(
  '/lab-tests',
  wrap(async (req, res) => {
    const tests = await M.LabTest.find({ active: true }).sort({ name: 1 }).lean();
    res.json(tests);
  })
);

router.get(
  '/lab-orders',
  wrap(async (req, res) => {
    const filter = {};
    if (req.query.patient && isValidId(req.query.patient)) {
      filter.patient = req.query.patient;
    }
    const orders = await M.LabOrder.find(filter)
      .populate('patient', 'patientId name phone ageYears gender')
      .populate('opVisit', 'opNumber visitAt')
      .populate('admission', 'ipNumber admittedAt status')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json(orders);
  })
);

router.post(
  '/lab-orders',
  validate(labOrderSchema),
  wrap(async (req, res) => {
    const result = await S.createLabOrder(req.body, req.user.id);
    res.status(201).json(result);
  })
);

router.post(
  '/lab-orders/:id/cancel',
  validate(cancelSchema),
  wrap(async (req, res) => {
    assertId(req.params.id, 'lab order ID');
    const result = await S.cancelLabOrder(
      req.params.id,
      req.body.reason,
      req.user.id
    );
    res.json(result);
  })
);

// ---------- Bills & Payments & Receipts ----------
router.get(
  '/bills',
  wrap(async (req, res) => {
    const filter = {};
    if (req.query.patient && isValidId(req.query.patient)) {
      filter.patient = req.query.patient;
    }
    const [bills, payments] = await Promise.all([
      M.Bill.find(filter)
        .populate('patient', 'patientId name phone')
        .populate('opVisit', 'opNumber feeReason status')
        .populate('admission', 'ipNumber status')
        .populate('labOrder', 'labNumber status')
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),
      M.Payment.find().lean(),
    ]);

    const paysByBill = new Map();
    const paysByAdm = new Map();
    for (const p of payments) {
      if (p.bill) {
        const k = String(p.bill);
        if (!paysByBill.has(k)) paysByBill.set(k, []);
        paysByBill.get(k).push(p);
      }
      if (p.admission) {
        const k = String(p.admission);
        if (!paysByAdm.has(k)) paysByAdm.set(k, []);
        paysByAdm.get(k).push(p);
      }
    }

    res.json(
      bills.map((b) => {
        let rel = paysByBill.get(String(b._id)) || [];
        if (b.admission) {
          const seen = new Set(rel.map((p) => String(p._id)));
          for (const p of paysByAdm.get(String(b.admission._id || b.admission)) || []) {
            if (!seen.has(String(p._id))) rel.push(p);
          }
        }
        const paidPaise = netPaidPaise(rel);
        const balancePaise = Math.max(0, b.totalPaise - paidPaise);
        return {
          ...b,
          paidPaise,
          balancePaise,
          status:
            b.totalPaise === 0
              ? 'ZERO_CHARGE'
              : balancePaise === 0
                ? 'PAID'
                : paidPaise > 0
                  ? 'PARTIAL'
                  : 'UNPAID',
        };
      })
    );
  })
);

router.get(
  '/bills/:id',
  wrap(async (req, res) => {
    assertId(req.params.id, 'bill ID');
    const data = await S.getBillDetails(req.params.id);
    res.json(data);
  })
);

router.get(
  '/bills/:id/receipt',
  wrap(async (req, res) => {
    assertId(req.params.id, 'bill ID');
    const data = await S.getBillDetails(req.params.id);
    res.json({
      hospital: {
        name: 'SWETHA HOSPITALS',
        tagline: 'Reception & Billing Department',
        address: 'Demo Campus · Fictional Data Only',
      },
      demo: true,
      ...data,
    });
  })
);

router.post(
  '/payments',
  validate(paymentSchema),
  wrap(async (req, res) => {
    const result = await S.recordPayment(req.body, req.user.id);
    res.status(result.duplicate ? 200 : 201).json(result);
  })
);

// ---------- Audit Logs (recent, read-only) ----------
router.get(
  '/audit-logs',
  wrap(async (req, res) => {
    const logs = await M.AuditLog.find()
      .populate('user', 'username role')
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json(logs);
  })
);

export default router;
