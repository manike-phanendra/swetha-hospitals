import bcrypt from 'bcryptjs';
import * as M from '../models/index.js';
import {
  offsetDateISO,
  calculateLineItem,
  calculateBillTotals,
} from '../rules/pharmacy.js';

export async function seedPharmacy(pharmacyPassword = process.env.PHARMACY_PASSWORD || 'pharmacy123') {
  // Ensure pharmacy user exists
  const hash = await bcrypt.hash(pharmacyPassword, 12);
  await M.User.updateOne(
    { username: 'pharmacy' },
    {
      $setOnInsert: {
        role: 'PHARMACY',
        passwordHash: hash,
        active: true,
      },
    },
    { upsert: true }
  );

  const medCount = await M.PharmacyMedicine.countDocuments();
  if (medCount > 0) {
    console.log('Pharmacy medicines already seeded (skipping)');
    return;
  }

  // Exact 32 fictional sample medicines from darshitha02/pharmacy
  const meds = [
    ['med_01', 'ParaRelief 500', 'Paracetamol', '500 mg', 'Tablet', 14, 22, 12, 'HealCore Pharma Ltd.', 60, [
      { batchId: 'b_01_1', batchNumber: 'PR-2401', expiryDate: offsetDateISO(-18), qty: 40 },
      { batchId: 'b_01_2', batchNumber: 'PR-2508', expiryDate: offsetDateISO(22), qty: 75 },
      { batchId: 'b_01_3', batchNumber: 'PR-2611', expiryDate: offsetDateISO(320), qty: 240 },
    ]],
    ['med_02', 'ParaRelief 650', 'Paracetamol', '650 mg', 'Tablet', 18, 30, 12, 'HealCore Pharma Ltd.', 50, [
      { batchId: 'b_02_1', batchNumber: 'PR6-2510', expiryDate: offsetDateISO(48), qty: 90 },
      { batchId: 'b_02_2', batchNumber: 'PR6-2603', expiryDate: offsetDateISO(410), qty: 180 },
    ]],
    ['med_03', 'AmoxiCare 250', 'Amoxicillin', '250 mg', 'Capsule', 42, 68, 12, 'NovaMed Lifesciences', 40, [
      { batchId: 'b_03_1', batchNumber: 'AM2-2509', expiryDate: offsetDateISO(19), qty: 35 },
      { batchId: 'b_03_2', batchNumber: 'AM2-2604', expiryDate: offsetDateISO(265), qty: 120 },
    ]],
    ['med_04', 'AmoxiCare 500', 'Amoxicillin', '500 mg', 'Capsule', 65, 98, 12, 'NovaMed Lifesciences', 45, [
      { batchId: 'b_04_1', batchNumber: 'AM5-2405', expiryDate: offsetDateISO(-9), qty: 25 },
      { batchId: 'b_04_2', batchNumber: 'AM5-2601', expiryDate: offsetDateISO(185), qty: 110 },
    ]],
    ['med_05', 'AzithroMax 500', 'Azithromycin', '500 mg', 'Tablet', 54, 84, 12, 'Zenith Biopharma', 35, [
      { batchId: 'b_05_1', batchNumber: 'AZ-2512', expiryDate: offsetDateISO(78), qty: 55 },
      { batchId: 'b_05_2', batchNumber: 'AZ-2607', expiryDate: offsetDateISO(390), qty: 95 },
    ]],
    ['med_06', 'PantoGuard 40', 'Pantoprazole', '40 mg', 'Tablet', 38, 62, 12, 'CureWell Formulations', 50, [
      { batchId: 'b_06_1', batchNumber: 'PG-2511', expiryDate: offsetDateISO(210), qty: 190 },
    ]],
    ['med_07', 'OmeCalm 20', 'Omeprazole', '20 mg', 'Capsule', 28, 45, 12, 'CureWell Formulations', 40, [
      { batchId: 'b_07_1', batchNumber: 'OM-2602', expiryDate: offsetDateISO(35), qty: 24 },
    ]],
    ['med_08', 'MetfoNorm 500', 'Metformin', '500 mg', 'Tablet', 22, 36, 5, 'DiabCare Labs', 80, [
      { batchId: 'b_08_1', batchNumber: 'MN-2605', expiryDate: offsetDateISO(340), qty: 260 },
    ]],
    ['med_09', 'AmloPress 5', 'Amlodipine', '5 mg', 'Tablet', 19, 32, 5, 'CardioPlus Remedies', 60, [
      { batchId: 'b_09_1', batchNumber: 'AP-2508', expiryDate: offsetDateISO(15), qty: 45 },
      { batchId: 'b_09_2', batchNumber: 'AP-2608', expiryDate: offsetDateISO(400), qty: 160 },
    ]],
    ['med_10', 'AtorvaStat 10', 'Atorvastatin', '10 mg', 'Tablet', 44, 72, 12, 'CardioPlus Remedies', 50, [
      { batchId: 'b_10_1', batchNumber: 'AT-2603', expiryDate: offsetDateISO(290), qty: 130 },
    ]],
    ['med_11', 'CetriClear 10', 'Cetirizine', '10 mg', 'Tablet', 12, 20, 12, 'AllerFree Pharma', 60, [
      { batchId: 'b_11_1', batchNumber: 'CC-2509', expiryDate: offsetDateISO(82), qty: 140 },
    ]],
    ['med_12', 'MontAirPlus', 'Montelukast + Levocetirizine', '10 mg / 5 mg', 'Tablet', 62, 96, 12, 'AllerFree Pharma', 40, [
      { batchId: 'b_12_1', batchNumber: 'MA-2601', expiryDate: offsetDateISO(235), qty: 18 },
    ]],
    ['med_13', 'CiproShield 500', 'Ciprofloxacin', '500 mg', 'Tablet', 36, 58, 12, 'Zenith Biopharma', 40, [
      { batchId: 'b_13_1', batchNumber: 'CS-2403', expiryDate: offsetDateISO(-32), qty: 30 },
      { batchId: 'b_13_2', batchNumber: 'CS-2604', expiryDate: offsetDateISO(310), qty: 115 },
    ]],
    ['med_14', 'CefixMed 200', 'Cefixime', '200 mg', 'Tablet', 74, 115, 12, 'NovaMed Lifesciences', 35, [
      { batchId: 'b_14_1', batchNumber: 'CM-2510', expiryDate: offsetDateISO(52), qty: 65 },
    ]],
    ['med_15', 'IbuEase 400', 'Ibuprofen', '400 mg', 'Tablet', 16, 26, 12, 'HealCore Pharma Ltd.', 50, [
      { batchId: 'b_15_1', batchNumber: 'IE-2602', expiryDate: offsetDateISO(280), qty: 175 },
    ]],
    ['med_16', 'DicloFast Gel', 'Diclofenac Diethylamine', '1.16% w/w (30g)', 'Ointment', 52, 85, 12, 'DermaCare Medics', 25, [
      { batchId: 'b_16_1', batchNumber: 'DF-2511', expiryDate: offsetDateISO(24), qty: 14 },
    ]],
    ['med_17', 'TussKoff Syrup', 'Dextromethorphan + Chlorpheniramine', '100 ml', 'Syrup', 58, 92, 12, 'Respira Health', 30, [
      { batchId: 'b_17_1', batchNumber: 'TK-2601', expiryDate: offsetDateISO(195), qty: 64 },
    ]],
    ['med_18', 'BroDilate Syrup', 'Ambroxol + Guaifenesin', '100 ml', 'Syrup', 64, 105, 12, 'Respira Health', 25, [
      { batchId: 'b_18_1', batchNumber: 'BD-2409', expiryDate: offsetDateISO(-6), qty: 12 },
      { batchId: 'b_18_2', batchNumber: 'BD-2606', expiryDate: offsetDateISO(250), qty: 48 },
    ]],
    ['med_19', 'SalbuMist Inhaler', 'Salbutamol', '100 mcg / puff', 'Inhaler', 110, 165, 12, 'Respira Health', 20, [
      { batchId: 'b_19_1', batchNumber: 'SM-2602', expiryDate: offsetDateISO(315), qty: 38 },
    ]],
    ['med_20', 'BudeAir Inhaler', 'Budesonide', '200 mcg / puff', 'Inhaler', 195, 290, 12, 'Respira Health', 15, [
      { batchId: 'b_20_1', batchNumber: 'BA-2601', expiryDate: offsetDateISO(275), qty: 9 },
    ]],
    ['med_21', 'CeftriVial 1g', 'Ceftriaxone', '1 g', 'Injection', 48, 78, 12, 'SterileInject Corp.', 30, [
      { batchId: 'b_21_1', batchNumber: 'CV-2510', expiryDate: offsetDateISO(68), qty: 50 },
      { batchId: 'b_21_2', batchNumber: 'CV-2605', expiryDate: offsetDateISO(360), qty: 90 },
    ]],
    ['med_22', 'InsulinGlarg Pen', 'Insulin Glargine', '100 IU/ml (3 ml)', 'Injection', 390, 540, 5, 'DiabCare Labs', 15, [
      { batchId: 'b_22_1', batchNumber: 'IG-2601', expiryDate: offsetDateISO(160), qty: 22 },
    ]],
    ['med_23', 'OndaStat Inj', 'Ondansetron', '2 mg/ml (2 ml)', 'Injection', 18, 32, 12, 'SterileInject Corp.', 40, [
      { batchId: 'b_23_1', batchNumber: 'OS-2603', expiryDate: offsetDateISO(295), qty: 105 },
    ]],
    ['med_24', 'OcuLube Drops', 'Carboxymethylcellulose', '0.5% w/v (10 ml)', 'Drops', 78, 128, 12, 'OptiVision Pharma', 20, [
      { batchId: 'b_24_1', batchNumber: 'OL-2509', expiryDate: offsetDateISO(28), qty: 26 },
    ]],
    ['med_25', 'MoxiEye Drops', 'Moxifloxacin', '0.5% w/v (5 ml)', 'Drops', 68, 112, 12, 'OptiVision Pharma', 20, [
      { batchId: 'b_25_1', batchNumber: 'ME-2604', expiryDate: offsetDateISO(240), qty: 42 },
    ]],
    ['med_26', 'MupiroHeal Oint', 'Mupirocin', '2% w/w (5 g)', 'Ointment', 72, 118, 12, 'DermaCare Medics', 20, [
      { batchId: 'b_26_1', batchNumber: 'MH-2602', expiryDate: offsetDateISO(220), qty: 34 },
    ]],
    ['med_27', 'ClopidHeart 75', 'Clopidogrel', '75 mg', 'Tablet', 46, 76, 12, 'CardioPlus Remedies', 40, [
      { batchId: 'b_27_1', batchNumber: 'CH-2603', expiryDate: offsetDateISO(330), qty: 85 },
    ]],
    ['med_28', 'TelmiCalm 40', 'Telmisartan', '40 mg', 'Tablet', 52, 86, 12, 'CardioPlus Remedies', 45, [
      { batchId: 'b_28_1', batchNumber: 'TC-2601', expiryDate: offsetDateISO(46), qty: 20 },
    ]],
    ['med_29', 'DoxyClear 100', 'Doxycycline', '100 mg', 'Capsule', 29, 48, 12, 'Zenith Biopharma', 35, [
      { batchId: 'b_29_1', batchNumber: 'DC-2512', expiryDate: offsetDateISO(87), qty: 70 },
    ]],
    ['med_30', 'VitaB12 Forte', 'Methylcobalamin + Folic Acid', '1500 mcg', 'Tablet', 68, 110, 18, 'NutriMed Healthcare', 30, [
      { batchId: 'b_30_1', batchNumber: 'VB-2604', expiryDate: offsetDateISO(350), qty: 95 },
    ]],
    ['med_31', 'CalciD3 Plus', 'Calcium Carbonate + Vitamin D3', '500 mg / 250 IU', 'Tablet', 54, 88, 18, 'NutriMed Healthcare', 40, [
      { batchId: 'b_31_1', batchNumber: 'CD-2602', expiryDate: offsetDateISO(270), qty: 112 },
    ]],
    ['med_32', 'ZincOral Drops', 'Zinc Gluconate', '20 mg/ml (15 ml)', 'Drops', 34, 56, 12, 'PediatriCare Labs', 25, [
      { batchId: 'b_32_1', batchNumber: 'ZO-2408', expiryDate: offsetDateISO(-12), qty: 16 },
    ]],
  ];

  const insertedMeds = await M.PharmacyMedicine.insertMany(
    meds.map(([code, brandName, genericName, strength, form, purchasePrice, mrp, gstPct, supplier, reorderLevel, batches]) => ({
      code,
      brandName,
      genericName,
      strength,
      form,
      purchasePrice,
      mrp,
      gstPct,
      supplier,
      reorderLevel,
      batches,
    }))
  );
  const byCode = new Map(insertedMeds.map((m) => [m.code, m]));

  // 5 sample prescriptions from darshitha02/pharmacy
  await M.PharmacyPrescription.insertMany([
    {
      patientName: 'Aarav Menon',
      patientId: 'SWP-2026-104',
      age: 34,
      gender: 'Male',
      doctorName: 'Dr. Kavita Rao',
      prescriptionDate: offsetDateISO(0),
      status: 'Pending',
      checkWithDoctor: false,
      items: [
        { medicineName: 'Paracetamol', strength: '500 mg', dosage: '1 tab', frequency: 'TID', duration: '5 days', quantity: 15, unclear: false },
        { medicineName: 'Pantoprazole', strength: '40 mg', dosage: '1 tab', frequency: 'OD before breakfast', duration: '7 days', quantity: 7, unclear: false },
      ],
    },
    {
      patientName: 'Meera Deshmukh',
      patientId: 'SWP-2026-118',
      age: 52,
      gender: 'Female',
      doctorName: 'Dr. Rajesh Kulkarni',
      prescriptionDate: offsetDateISO(0),
      status: 'Pending',
      checkWithDoctor: true,
      clarificationNote: 'Handwritten strength for AmoxiCare unclear (250 mg vs 500 mg) — verify with Dr. Kulkarni before dispensing.',
      items: [
        { medicineName: 'Amoxicillin', strength: '250 mg / 500 mg?', dosage: '1 cap', frequency: 'TID', duration: '5 days', quantity: 15, unclear: true },
      ],
    },
    {
      patientName: 'Vikramaditya Nair',
      patientId: 'SWP-2026-091',
      age: 61,
      gender: 'Male',
      doctorName: 'Dr. S. Subramanian',
      prescriptionDate: offsetDateISO(-1),
      status: 'Partly Dispensed',
      checkWithDoctor: false,
      items: [
        { medicineName: 'Metformin', strength: '500 mg', dosage: '1 tab', frequency: 'BID', duration: '30 days', quantity: 60, unclear: false },
        { medicineName: 'Amlodipine', strength: '5 mg', dosage: '1 tab', frequency: 'OD morning', duration: '30 days', quantity: 30, unclear: false },
      ],
    },
    {
      patientName: 'Ananya Iyer',
      patientId: 'SWP-2026-083',
      age: 27,
      gender: 'Female',
      doctorName: 'Dr. Priya Sen',
      prescriptionDate: offsetDateISO(-2),
      status: 'Dispensed',
      checkWithDoctor: false,
      items: [
        { medicineName: 'Cetirizine', strength: '10 mg', dosage: '1 tab', frequency: 'HS bedtime', duration: '10 days', quantity: 10, unclear: false },
      ],
    },
    {
      patientName: 'Rohan Chatterjee',
      patientId: 'SWP-2026-129',
      age: 44,
      gender: 'Male',
      doctorName: 'Dr. Arvind Verma',
      prescriptionDate: offsetDateISO(0),
      status: 'Pending',
      checkWithDoctor: false,
      items: [
        { medicineName: 'Azithromycin', strength: '500 mg', dosage: '1 tab', frequency: 'OD', duration: '3 days', quantity: 3, unclear: false },
        { medicineName: 'Dextromethorphan + Chlorpheniramine', strength: '100 ml', dosage: '10 ml', frequency: 'TID', duration: '5 days', quantity: 1, unclear: false },
      ],
    },
  ]);

  // 3 sample bills
  const today = offsetDateISO(0);
  const yesterday = offsetDateISO(-1);
  const todayTag = today.replace(/-/g, '');
  const yestTag = yesterday.replace(/-/g, '');

  const makeBill = (billNumber, billDate, patient, rawItems, paymentMethod) => {
    const items = rawItems.map((it) => ({
      ...it,
      ...calculateLineItem(it),
    }));
    const totals = calculateBillTotals(items);
    return {
      billNumber,
      transactionId: `seed_${billNumber}`,
      billDate,
      ...patient,
      items,
      ...totals,
      paymentMethod,
      staffName: 'pharmacy',
      status: 'Paid',
      demo: true,
    };
  };

  await M.PharmacyBill.insertMany([
    makeBill(
      `SM-${todayTag}-0002`,
      today,
      { patientName: 'Neha Kapoor', patientId: 'SWP-2026-122', age: 29, gender: 'Female', doctorName: 'Dr. Kavita Rao', prescriptionDate: today },
      [
        { medicineId: byCode.get('med_01')._id, brandName: 'ParaRelief 500', genericName: 'Paracetamol', strength: '500 mg', form: 'Tablet', batchId: 'b_01_2', batchNumber: 'PR-2508', expiryDate: offsetDateISO(22), qty: 10, mrp: 22, discountPct: 5, gstPct: 12 },
        { medicineId: byCode.get('med_06')._id, brandName: 'PantoGuard 40', genericName: 'Pantoprazole', strength: '40 mg', form: 'Tablet', batchId: 'b_06_1', batchNumber: 'PG-2511', expiryDate: offsetDateISO(210), qty: 5, mrp: 62, discountPct: 0, gstPct: 12 },
      ],
      'UPI'
    ),
    makeBill(
      `SM-${todayTag}-0001`,
      today,
      { patientName: 'Suresh Babu', patientId: 'SWP-2026-119', age: 58, gender: 'Male', doctorName: 'Dr. S. Subramanian', prescriptionDate: today },
      [
        { medicineId: byCode.get('med_10')._id, brandName: 'AtorvaStat 10', genericName: 'Atorvastatin', strength: '10 mg', form: 'Tablet', batchId: 'b_10_1', batchNumber: 'AT-2603', expiryDate: offsetDateISO(290), qty: 4, mrp: 72, discountPct: 10, gstPct: 12 },
      ],
      'Card'
    ),
    makeBill(
      `SM-${yestTag}-0001`,
      yesterday,
      { patientName: 'Ananya Iyer', patientId: 'SWP-2026-083', age: 27, gender: 'Female', doctorName: 'Dr. Priya Sen', prescriptionDate: offsetDateISO(-2) },
      [
        { medicineId: byCode.get('med_11')._id, brandName: 'CetriClear 10', genericName: 'Cetirizine', strength: '10 mg', form: 'Tablet', batchId: 'b_11_1', batchNumber: 'CC-2509', expiryDate: offsetDateISO(82), qty: 6, mrp: 20, discountPct: 0, gstPct: 12 },
      ],
      'Cash'
    ),
  ]);

  await M.Counter.updateOne(
    { _id: `SM-${todayTag}` },
    { $set: { seq: 2 } },
    { upsert: true }
  );

  console.log('Seeded pharmacy: user (pharmacy), 32 medicines, 5 prescriptions, 3 bills');
}
