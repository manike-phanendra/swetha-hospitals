import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const id = (ref) => ({ type: Schema.Types.ObjectId, ref });
const unique = { type: String, required: true, unique: true };
const opts = { timestamps: true };

export const Counter = model('Counter', new Schema({ _id: String, seq: Number }));

export const User = model(
  'User',
  new Schema(
    {
      username: unique,
      passwordHash: String,
      role: {
        type: String,
        enum: ['RECEPTION', 'PHARMACY', 'ADMIN'],
        default: 'RECEPTION',
      },
      active: { type: Boolean, default: true },
    },
    opts
  )
);

export const Patient = model(
  'Patient',
  new Schema(
    {
      patientId: unique,
      name: { type: String, required: true, trim: true },
      phone: { type: String, required: true, index: true }, // NOT unique
      dob: Date,
      ageYears: Number,
      gender: { type: String, enum: ['Male', 'Female', 'Other'] },
      address: String,
      bloodGroup: {
        type: String,
        enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'],
        default: 'Unknown',
      },
      emergencyName: String,
      emergencyPhone: String,
    },
    opts
  )
);

export const OpVisit = model(
  'OpVisit',
  new Schema(
    {
      opNumber: unique,
      patient: { ...id('Patient'), required: true, index: true },
      visitAt: { type: Date, required: true, index: true },
      token: Number,
      department: String,
      doctorName: String,
      problem: String,
      systolic: Number,
      diastolic: Number,
      temperatureC: Number,
      pulse: Number,
      spo2: Number,
      weightKg: Number,
      feePaise: Number,
      feeReason: String,
      status: {
        type: String,
        default: 'PENDING_PAYMENT',
        enum: ['PENDING_PAYMENT', 'WAITING', 'COMPLETED', 'CANCELLED'],
      },
      refunded: { type: Boolean, default: false },
      cancelReason: String,
    },
    opts
  )
);

export const Bed = model(
  'Bed',
  new Schema(
    {
      bedCode: unique,
      floor: String,
      roomType: { type: String, enum: ['NON_AC', 'AC', 'ICU'], required: true },
      status: {
        type: String,
        default: 'AVAILABLE',
        enum: ['AVAILABLE', 'OCCUPIED', 'CLEANING', 'MAINTENANCE'],
      },
    },
    opts
  )
);

const admissionSchema = new Schema(
  {
    ipNumber: unique,
    patient: { ...id('Patient'), required: true },
    admittedAt: { type: Date, required: true },
    dischargedAt: Date,
    stays: [
      {
        from: { type: Date, required: true },
        bed: id('Bed'),
        bedCode: String,
        roomType: { type: String, enum: ['NON_AC', 'AC', 'ICU'] },
        ratePaise: Number,
      },
    ],
    reason: String,
    doctorName: String,
    balanceReason: String,
    status: {
      type: String,
      default: 'ACTIVE',
      enum: ['ACTIVE', 'DISCHARGED', 'CANCELLED'],
    },
  },
  opts
);
// One active admission per patient
admissionSchema.index(
  { patient: 1 },
  { unique: true, partialFilterExpression: { status: 'ACTIVE' } }
);
export const Admission = model('Admission', admissionSchema);

const medEntrySchema = new Schema(
  {
    admission: { ...id('Admission'), required: true },
    date: { type: String, required: true }, // IST YYYY-MM-DD
    medicine: { type: String, required: true },
    dose: String,
    frequency: String,
    quantity: { type: Number, required: true },
    amountPaise: { type: Number, required: true },
    recordedBy: id('User'),
    voided: { type: Boolean, default: false },
    voidReason: String,
  },
  opts
);
medEntrySchema.index({ admission: 1, date: 1 });
export const MedEntry = model('MedEntry', medEntrySchema);

export const LabTest = model(
  'LabTest',
  new Schema(
    {
      code: unique,
      name: { type: String, required: true },
      pricePaise: { type: Number, required: true },
      active: { type: Boolean, default: true },
    },
    opts
  )
);

export const LabOrder = model(
  'LabOrder',
  new Schema(
    {
      labNumber: unique,
      patient: { ...id('Patient'), required: true, index: true },
      opVisit: id('OpVisit'),
      admission: id('Admission'),
      prescribedBy: { type: String, required: true },
      lines: [
        {
          label: String,
          qty: Number,
          ratePaise: Number,
          amountPaise: Number,
        },
      ], // price copied when ordered
      totalPaise: { type: Number, required: true },
      status: {
        type: String,
        enum: [
          'PENDING_PAYMENT',
          'PAID',
          'ON_IP_BILL',
          'SAMPLE_COLLECTED',
          'REPORTED',
          'CANCELLED',
        ],
        required: true,
      },
      cancelReason: String,
    },
    opts
  )
);

export const Bill = model(
  'Bill',
  new Schema(
    {
      billNumber: unique,
      patient: { ...id('Patient'), required: true, index: true },
      opVisit: id('OpVisit'),
      admission: id('Admission'),
      labOrder: id('LabOrder'),
      lines: [
        {
          label: String,
          qty: Number,
          ratePaise: Number,
          amountPaise: Number,
        },
      ],
      totalPaise: { type: Number, required: true }, // never edited after issue
      balanceReason: String,
    },
    opts
  )
);

export const Payment = model(
  'Payment',
  new Schema(
    {
      paymentNumber: unique,
      requestKey: unique, // stops double clicks
      patient: { ...id('Patient'), required: true, index: true },
      bill: id('Bill'),
      opVisit: id('OpVisit'),
      admission: id('Admission'),
      labOrder: id('LabOrder'),
      type: {
        type: String,
        enum: ['PAYMENT', 'REFUND'],
        default: 'PAYMENT',
      },
      method: {
        type: String,
        enum: ['CASH', 'UPI', 'CARD'],
        required: true,
      },
      amountPaise: { type: Number, required: true },
      demo: { type: Boolean, default: true },
      reason: String,
      receivedBy: id('User'),
    },
    opts
  )
);

export const AuditLog = model(
  'AuditLog',
  new Schema(
    {
      user: id('User'),
      action: String,
      recordType: String,
      recordId: String,
      reason: String,
    },
    opts
  )
);

// ---------- Pharmacy Module (Swetha Medicals) ----------
const pharmacyBatchSchema = new Schema(
  {
    batchId: { type: String, required: true },
    batchNumber: { type: String, required: true, trim: true },
    expiryDate: { type: String, required: true }, // YYYY-MM-DD
    qty: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

export const PharmacyMedicine = model(
  'PharmacyMedicine',
  new Schema(
    {
      code: { type: String, unique: true, sparse: true },
      brandName: { type: String, required: true, trim: true, index: true },
      genericName: { type: String, required: true, trim: true, index: true },
      strength: { type: String, default: '' },
      form: {
        type: String,
        default: 'Tablet',
        enum: [
          'Tablet',
          'Capsule',
          'Syrup',
          'Injection',
          'Inhaler',
          'Drops',
          'Ointment',
          'Other',
        ],
      },
      purchasePrice: { type: Number, default: 0 },
      mrp: { type: Number, required: true },
      gstPct: { type: Number, default: 12 },
      supplier: { type: String, default: '' },
      reorderLevel: { type: Number, default: 20 },
      batches: [pharmacyBatchSchema],
    },
    opts
  )
);

export const PharmacyPrescription = model(
  'PharmacyPrescription',
  new Schema(
    {
      patientName: { type: String, required: true, trim: true },
      patientId: { type: String, default: '' },
      age: { type: Number },
      gender: { type: String, default: 'Other' },
      doctorName: { type: String, required: true, trim: true },
      prescriptionDate: { type: String, required: true },
      status: {
        type: String,
        enum: ['Pending', 'Partly Dispensed', 'Dispensed'],
        default: 'Pending',
      },
      checkWithDoctor: { type: Boolean, default: false },
      clarificationNote: { type: String, default: '' },
      photoDataUrl: { type: String, default: '' },
      items: [
        {
          medicineName: String,
          strength: String,
          dosage: String,
          frequency: String,
          duration: String,
          quantity: Number,
          unclear: { type: Boolean, default: false },
        },
      ],
    },
    opts
  )
);

export const PharmacyBill = model(
  'PharmacyBill',
  new Schema(
    {
      billNumber: unique,
      transactionId: unique,
      billDate: { type: String, required: true, index: true },
      patientName: { type: String, required: true },
      patientId: { type: String, default: '' },
      age: { type: Number },
      gender: { type: String, default: '' },
      doctorName: { type: String, default: '' },
      prescriptionDate: { type: String, default: '' },
      linkedPrescription: id('PharmacyPrescription'),
      items: [
        {
          medicineId: id('PharmacyMedicine'),
          brandName: String,
          genericName: String,
          strength: String,
          form: String,
          batchId: String,
          batchNumber: String,
          expiryDate: String,
          qty: Number,
          mrp: Number,
          discountPct: Number,
          gstPct: Number,
          subtotal: Number,
          discountAmount: Number,
          taxableValue: Number,
          gstAmount: Number,
          lineTotal: Number,
        },
      ],
      subtotal: Number,
      totalDiscount: Number,
      totalTaxable: Number,
      totalGst: Number,
      grandTotal: Number,
      paymentMethod: {
        type: String,
        enum: ['Cash', 'Card', 'UPI'],
        required: true,
      },
      staffName: { type: String, default: 'Pharmacy Counter Staff' },
      status: { type: String, default: 'Paid' },
      demo: { type: Boolean, default: true },
    },
    opts
  )
);
