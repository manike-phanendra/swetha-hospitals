import express from 'express';
import mongoose from 'mongoose';
import * as M from '../models/index.js';
import {
  daysUntilExpiry,
  getExpiryStatus,
  getTotalValidStock,
  calculateLineItem,
  calculateBillTotals,
  round2,
  offsetDateISO,
} from '../rules/pharmacy.js';

const router = express.Router();
const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
const fail = (message, status = 400) =>
  Object.assign(new Error(message), { status });

const uid = (prefix) =>
  `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

function enrichMedicine(med) {
  const obj = med.toObject ? med.toObject() : med;
  const batches = (obj.batches || []).map((b) => ({
    ...b,
    expiry: getExpiryStatus(b.expiryDate),
  }));
  const validStock = getTotalValidStock(obj);
  const expiredQty = batches
    .filter((b) => b.expiry.bucket === 'expired')
    .reduce((s, b) => s + Number(b.qty || 0), 0);
  const isLowStock = validStock <= Number(obj.reorderLevel || 0);
  return {
    ...obj,
    batches,
    validStock,
    expiredQty,
    isLowStock,
  };
}

// ---------- Summary Dashboard ----------
router.get(
  '/summary',
  wrap(async (req, res) => {
    const today = offsetDateISO(0);
    const [medicines, bills, prescriptions] = await Promise.all([
      M.PharmacyMedicine.find().sort({ brandName: 1 }).lean(),
      M.PharmacyBill.find().sort({ createdAt: -1 }).lean(),
      M.PharmacyPrescription.find().sort({ createdAt: -1 }).lean(),
    ]);

    const enriched = medicines.map(enrichMedicine);
    const totalAvailableStock = enriched.reduce((s, m) => s + m.validStock, 0);
    const lowStockItems = enriched.filter((m) => m.isLowStock);

    let expiredBatches = 0;
    let expiringSoon90 = 0;
    const expiryAlerts = [];
    for (const m of enriched) {
      for (const b of m.batches) {
        if (b.qty <= 0) continue;
        if (b.expiry.bucket === 'expired') {
          expiredBatches++;
          expiryAlerts.push({
            medicineId: m._id,
            brandName: m.brandName,
            strength: m.strength,
            batchNumber: b.batchNumber,
            expiryDate: b.expiryDate,
            qty: b.qty,
            expiry: b.expiry,
          });
        } else if (['30', '60', '90'].includes(b.expiry.bucket)) {
          expiringSoon90++;
          expiryAlerts.push({
            medicineId: m._id,
            brandName: m.brandName,
            strength: m.strength,
            batchNumber: b.batchNumber,
            expiryDate: b.expiryDate,
            qty: b.qty,
            expiry: b.expiry,
          });
        }
      }
    }
    expiryAlerts.sort((a, b) => a.expiry.days - b.expiry.days);

    const todayBills = bills.filter((b) => b.billDate === today);
    const todaySales = round2(
      todayBills.reduce((s, b) => s + Number(b.grandTotal || 0), 0)
    );
    const pendingRx = prescriptions.filter(
      (r) => r.status !== 'Dispensed'
    ).length;
    const doctorCheckRx = prescriptions.filter(
      (r) => r.checkWithDoctor && r.status !== 'Dispensed'
    ).length;

    res.json({
      date: today,
      cards: {
        totalMedicines: enriched.length,
        totalAvailableStock,
        lowStockCount: lowStockItems.length,
        expiredBatches,
        expiringSoon90,
        todaySales,
        todayBills: todayBills.length,
        pendingRx,
        doctorCheckRx,
      },
      recentBills: bills.slice(0, 6),
      lowStockAlerts: lowStockItems.slice(0, 6),
      expiryAlerts: expiryAlerts.slice(0, 6),
    });
  })
);

// ---------- Medicines & Stock ----------
router.get(
  '/medicines',
  wrap(async (req, res) => {
    const q = String(req.query.q || '').trim();
    const form = String(req.query.form || '').trim();
    const filter = {};
    if (form && form !== 'All') filter.form = form;
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ brandName: regex }, { genericName: regex }, { supplier: regex }];
    }
    const list = await M.PharmacyMedicine.find(filter)
      .sort({ brandName: 1 })
      .lean();
    res.json(list.map(enrichMedicine));
  })
);

router.post(
  '/medicines',
  wrap(async (req, res) => {
    const {
      brandName,
      genericName,
      strength,
      form,
      purchasePrice,
      mrp,
      gstPct,
      supplier,
      reorderLevel,
      batchNumber,
      expiryDate,
      qty,
    } = req.body ?? {};
    if (!brandName?.trim() || !genericName?.trim()) {
      throw fail('Brand name and generic name are required');
    }
    if (!Number(mrp) || Number(mrp) <= 0) {
      throw fail('MRP must be a positive amount');
    }
    const batches = [];
    if (batchNumber?.trim() && expiryDate && Number(qty) > 0) {
      batches.push({
        batchId: uid('b'),
        batchNumber: batchNumber.trim(),
        expiryDate,
        qty: Math.max(0, Math.floor(Number(qty))),
      });
    }
    const med = await M.PharmacyMedicine.create({
      code: uid('MED').toUpperCase(),
      brandName: brandName.trim(),
      genericName: genericName.trim(),
      strength: String(strength || '').trim(),
      form: form || 'Tablet',
      purchasePrice: Math.max(0, Number(purchasePrice) || 0),
      mrp: Number(mrp),
      gstPct: Math.max(0, Number(gstPct ?? 12)),
      supplier: String(supplier || '').trim(),
      reorderLevel: Math.max(0, Math.floor(Number(reorderLevel ?? 20))),
      batches,
    });
    res.status(201).json(enrichMedicine(med));
  })
);

router.patch(
  '/medicines/:id',
  wrap(async (req, res) => {
    const med = await M.PharmacyMedicine.findById(req.params.id);
    if (!med) throw fail('Medicine not found', 404);
    const allowed = [
      'brandName',
      'genericName',
      'strength',
      'form',
      'purchasePrice',
      'mrp',
      'gstPct',
      'supplier',
      'reorderLevel',
    ];
    for (const k of allowed) {
      if (req.body?.[k] !== undefined) med[k] = req.body[k];
    }
    await med.save();
    res.json(enrichMedicine(med));
  })
);

router.post(
  '/medicines/:id/batches',
  wrap(async (req, res) => {
    const { batchNumber, expiryDate, qty } = req.body ?? {};
    if (!batchNumber?.trim() || !expiryDate || !(Number(qty) > 0)) {
      throw fail('Batch number, expiry date, and positive quantity are required');
    }
    const med = await M.PharmacyMedicine.findById(req.params.id);
    if (!med) throw fail('Medicine not found', 404);
    med.batches.push({
      batchId: uid('b'),
      batchNumber: batchNumber.trim(),
      expiryDate,
      qty: Math.floor(Number(qty)),
    });
    await med.save();
    res.status(201).json(enrichMedicine(med));
  })
);

router.patch(
  '/medicines/:id/batches/:batchId',
  wrap(async (req, res) => {
    const qty = Number(req.body?.qty);
    if (!Number.isFinite(qty) || qty < 0) {
      throw fail('Quantity must be 0 or higher');
    }
    const med = await M.PharmacyMedicine.findById(req.params.id);
    if (!med) throw fail('Medicine not found', 404);
    const batch = med.batches.find((b) => b.batchId === req.params.batchId);
    if (!batch) throw fail('Batch not found', 404);
    batch.qty = Math.floor(qty);
    await med.save();
    res.json(enrichMedicine(med));
  })
);

// ---------- Billing (Atomic Transaction + Idempotency + FEFO Validation) ----------
router.get(
  '/bills',
  wrap(async (req, res) => {
    const q = String(req.query.q || '').trim();
    const filter = {};
    if (q) {
      const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [
        { billNumber: regex },
        { patientName: regex },
        { patientId: regex },
        { doctorName: regex },
      ];
    }
    const bills = await M.PharmacyBill.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json(bills);
  })
);

router.get(
  '/bills/:id',
  wrap(async (req, res) => {
    const bill = await M.PharmacyBill.findById(req.params.id).lean();
    if (!bill) throw fail('Pharmacy bill not found', 404);
    res.json(bill);
  })
);

router.post(
  '/bills',
  wrap(async (req, res) => {
    const {
      transactionId,
      patient,
      items,
      paymentMethod,
      linkedPrescriptionId,
    } = req.body ?? {};

    if (!transactionId) throw fail('transactionId is required');
    if (!patient?.patientName?.trim()) throw fail('Patient name is required');
    if (!Array.isArray(items) || !items.length) {
      throw fail('Add at least one medicine to bill');
    }
    if (!['Cash', 'Card', 'UPI'].includes(paymentMethod)) {
      throw fail('Choose payment method: Cash, Card, or UPI');
    }

    // Idempotency check
    const existing = await M.PharmacyBill.findOne({ transactionId }).lean();
    if (existing) {
      return res.status(200).json({ duplicate: true, bill: existing });
    }

    let result;
    await mongoose.connection.transaction(async (session) => {
      const dup = await M.PharmacyBill.findOne({ transactionId }).session(session);
      if (dup) {
        result = { duplicate: true, bill: dup };
        return;
      }

      if (linkedPrescriptionId) {
        const rxCheck = await M.PharmacyPrescription.findById(
          linkedPrescriptionId
        ).session(session);
        if (rxCheck?.checkWithDoctor) {
          throw fail(
            'This prescription is flagged "Check with doctor". Clear the flag after verifying with the doctor before billing.',
            409
          );
        }
      }

      // Validate & deduct every line atomically using server medicine prices (MRP & GST)
      const computedItems = [];
      for (const reqLine of items) {
        const med = await M.PharmacyMedicine.findById(
          reqLine.medicineId
        ).session(session);
        if (!med) throw fail(`Medicine not found`, 404);

        const batch = med.batches.find((b) => b.batchId === reqLine.batchId);
        if (!batch) {
          throw fail(`Batch not found for ${med.brandName}`, 404);
        }
        if (daysUntilExpiry(batch.expiryDate) < 0) {
          throw fail(
            `Expired batch ${batch.batchNumber} (${med.brandName}) cannot be billed.`,
            409
          );
        }
        const qty = Math.floor(Number(reqLine.qty));
        if (!qty || qty <= 0) {
          throw fail(`Quantity must be positive for ${med.brandName}`, 400);
        }
        if (qty > batch.qty) {
          throw fail(
            `Insufficient stock in batch ${batch.batchNumber} for ${med.brandName} (Available: ${batch.qty}).`,
            409
          );
        }

        batch.qty -= qty;
        await med.save({ session });

        const calc = calculateLineItem({
          qty,
          mrp: med.mrp,
          discountPct: reqLine.discountPct || 0,
          gstPct: med.gstPct,
        });
        computedItems.push({
          medicineId: med._id,
          brandName: med.brandName,
          genericName: med.genericName,
          strength: med.strength,
          form: med.form,
          batchId: batch.batchId,
          batchNumber: batch.batchNumber,
          expiryDate: batch.expiryDate,
          ...calc,
        });
      }

      const totals = calculateBillTotals(computedItems);
      const today = offsetDateISO(0);
      const dateTag = today.replace(/-/g, '');
      const counter = await M.Counter.findOneAndUpdate(
        { _id: `SM-${dateTag}` },
        { $inc: { seq: 1 } },
        { upsert: true, returnDocument: 'after', session }
      );
      const billNumber = `SM-${dateTag}-${String(counter.seq).padStart(4, '0')}`;

      const [bill] = await M.PharmacyBill.create(
        [
          {
            billNumber,
            transactionId,
            billDate: today,
            patientName: patient.patientName.trim(),
            patientId: String(patient.patientId || '').trim(),
            age: patient.age ? Number(patient.age) : undefined,
            gender: patient.gender || '',
            doctorName: String(patient.doctorName || '').trim(),
            prescriptionDate: patient.prescriptionDate || today,
            linkedPrescription: linkedPrescriptionId || undefined,
            items: computedItems,
            ...totals,
            paymentMethod,
            staffName: req.user?.username || 'pharmacy',
            status: 'Paid',
            demo: true,
          },
        ],
        { session }
      );

      if (linkedPrescriptionId) {
        const rx = await M.PharmacyPrescription.findById(
          linkedPrescriptionId
        ).session(session);
        if (rx) {
          const billedNames = new Set(
            computedItems.map((i) => i.genericName.toLowerCase())
          );
          const totalPrescribed = (rx.items || []).length;
          const matchedCount = (rx.items || []).filter(
            (ri) =>
              billedNames.has(String(ri.medicineName || '').toLowerCase()) ||
              computedItems.some((bi) =>
                `${bi.brandName} ${bi.genericName}`
                  .toLowerCase()
                  .includes(String(ri.medicineName || '').toLowerCase())
              )
          ).length;
          rx.status =
            matchedCount >= totalPrescribed && totalPrescribed > 0
              ? 'Dispensed'
              : 'Partly Dispensed';
          await rx.save({ session });
        }
      }

      await M.AuditLog.create(
        [
          {
            user: req.user.id,
            action: 'PAYMENT',
            recordType: 'PharmacyBill',
            recordId: bill.billNumber,
            reason: `Pharmacy ${paymentMethod} ₹${totals.grandTotal.toFixed(2)}`,
          },
        ],
        { session }
      );

      result = { duplicate: false, bill };
    });

    res.status(result.duplicate ? 200 : 201).json(result);
  })
);

// ---------- Prescriptions ----------
router.get(
  '/prescriptions',
  wrap(async (req, res) => {
    const list = await M.PharmacyPrescription.find()
      .sort({ createdAt: -1 })
      .lean();
    res.json(list);
  })
);

router.post(
  '/prescriptions',
  wrap(async (req, res) => {
    const {
      patientName,
      patientId,
      age,
      gender,
      doctorName,
      prescriptionDate,
      checkWithDoctor,
      clarificationNote,
      photoDataUrl,
      items,
    } = req.body ?? {};
    if (!patientName?.trim() || !doctorName?.trim()) {
      throw fail('Patient name and doctor name are required');
    }
    const rx = await M.PharmacyPrescription.create({
      patientName: patientName.trim(),
      patientId: String(patientId || '').trim(),
      age: age ? Number(age) : undefined,
      gender: gender || 'Other',
      doctorName: doctorName.trim(),
      prescriptionDate: prescriptionDate || offsetDateISO(0),
      status: 'Pending',
      checkWithDoctor: Boolean(checkWithDoctor),
      clarificationNote: String(clarificationNote || '').trim(),
      photoDataUrl: String(photoDataUrl || ''),
      items: Array.isArray(items) ? items : [],
    });
    res.status(201).json(rx);
  })
);

router.patch(
  '/prescriptions/:id',
  wrap(async (req, res) => {
    const rx = await M.PharmacyPrescription.findById(req.params.id);
    if (!rx) throw fail('Prescription not found', 404);
    for (const k of ['status', 'checkWithDoctor', 'clarificationNote']) {
      if (req.body?.[k] !== undefined) rx[k] = req.body[k];
    }
    await rx.save();
    res.json(rx);
  })
);

export default router;
