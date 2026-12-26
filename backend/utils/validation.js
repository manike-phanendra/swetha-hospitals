import { z } from 'zod';

export const BLOOD_GROUPS = [
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
  'Unknown',
];

export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required'),
  password: z.string().min(1, 'Password is required'),
});

export const createPatientSchema = z
  .object({
    name: z.string().trim().min(2, 'Full name is required').max(120),
    phone: z
      .string()
      .trim()
      .regex(/^\d{10}$/, 'Phone number must be exactly 10 digits'),
    dob: z.string().optional().nullable(),
    ageYears: z.coerce
      .number()
      .int('Age must be a whole number')
      .min(0, 'Age cannot be negative')
      .max(130, 'Invalid age')
      .optional(),
    gender: z.enum(['Male', 'Female', 'Other']),
    address: z.string().trim().max(300).optional().default(''),
    bloodGroup: z.enum(BLOOD_GROUPS).default('Unknown'),
    emergencyName: z.string().trim().max(120).optional().default(''),
    emergencyPhone: z
      .string()
      .trim()
      .refine((v) => v === '' || /^\d{10}$/.test(v), {
        message: 'Emergency phone must be 10 digits',
      })
      .optional()
      .default(''),
  })
  .refine((d) => Boolean(d.dob) || d.ageYears !== undefined, {
    message: 'Provide either Date of Birth or Age in years',
    path: ['ageYears'],
  });

export const createOpVisitSchema = z
  .object({
    patient: objectIdSchema,
    department: z.string().trim().min(1, 'Department is required').max(80),
    doctorName: z.string().trim().min(1, 'Doctor name is required').max(100),
    problem: z.string().trim().min(2, 'Chief complaint is required').max(500),
    systolic: z.coerce
      .number()
      .int('Systolic BP must be a whole number')
      .min(50, 'Systolic BP out of range (50–300)')
      .max(300, 'Systolic BP out of range (50–300)'),
    diastolic: z.coerce
      .number()
      .int('Diastolic BP must be a whole number')
      .min(30, 'Diastolic BP out of range (30–200)')
      .max(200, 'Diastolic BP out of range (30–200)'),
    temperatureC: z.coerce
      .number()
      .min(30, 'Temperature must be between 30 and 45 °C')
      .max(45, 'Temperature must be between 30 and 45 °C'),
    pulse: z.coerce
      .number()
      .int('Pulse must be a whole number')
      .min(20, 'Pulse out of range (20–250)')
      .max(250, 'Pulse out of range (20–250)'),
    spo2: z.coerce
      .number()
      .int('SpO2 must be a whole number')
      .min(50, 'SpO2 out of range (50–100)')
      .max(100, 'SpO2 out of range (50–100)'),
    weightKg: z.coerce
      .number()
      .positive('Weight must be positive')
      .max(350, 'Weight out of range'),
  })
  .refine((d) => d.systolic > d.diastolic, {
    message: 'Systolic BP must be higher than Diastolic BP',
    path: ['systolic'],
  });

export const cancelSchema = z.object({
  reason: z.string().trim().min(3, 'Provide a cancellation reason').max(300),
});

export const bedStatusSchema = z.object({
  status: z.enum(['AVAILABLE', 'CLEANING', 'MAINTENANCE']),
  reason: z.string().trim().max(300).optional().default(''),
});

export const admitSchema = z.object({
  patient: objectIdSchema,
  bed: objectIdSchema,
  doctorName: z.string().trim().max(100).optional().default(''),
  reason: z.string().trim().max(300).optional().default(''),
});

export const transferSchema = z.object({
  bed: objectIdSchema,
  reason: z.string().trim().max(300).optional().default('Clinical transfer'),
});

export const medicationSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .optional(),
  medicine: z.string().trim().min(1, 'Medicine name is required').max(150),
  dose: z.string().trim().max(60).optional().default(''),
  frequency: z.string().trim().max(60).optional().default(''),
  quantity: z.coerce
    .number()
    .int('Quantity must be a whole number')
    .positive('Quantity must be positive'),
  amountPaise: z.coerce
    .number()
    .int('Amount must be integer paise')
    .positive('Amount must be positive'),
});

export const voidMedSchema = z.object({
  reason: z.string().trim().min(3, 'Provide a reason to void entry').max(300),
});

export const dischargeSchema = z.object({
  balanceReason: z.string().trim().max(300).optional().default(''),
  payment: z
    .object({
      amountPaise: z.coerce.number().int().positive(),
      method: z.enum(['CASH', 'UPI', 'CARD']),
      requestKey: z.string().trim().min(6).max(120),
    })
    .optional(),
});

export const labOrderSchema = z
  .object({
    opVisit: objectIdSchema.optional(),
    admission: objectIdSchema.optional(),
    testIds: z.array(objectIdSchema).min(1, 'Select at least one lab test'),
    prescribedBy: z
      .string()
      .trim()
      .min(2, 'Enter the prescribing doctor name')
      .max(100),
  })
  .refine((d) => Boolean(d.opVisit) !== Boolean(d.admission), {
    message: 'Choose exactly one OP visit or active IP admission',
  });

export const paymentSchema = z
  .object({
    requestKey: z.string().trim().min(6, 'requestKey is required').max(120),
    bill: objectIdSchema.optional(),
    admission: objectIdSchema.optional(),
    opVisit: objectIdSchema.optional(),
    labOrder: objectIdSchema.optional(),
    type: z.enum(['PAYMENT', 'REFUND']).default('PAYMENT'),
    method: z.enum(['CASH', 'UPI', 'CARD']),
    amountPaise: z.coerce
      .number()
      .int('Amount must be integer paise')
      .positive('Amount must be positive'),
    reason: z.string().trim().max(300).optional().default(''),
  })
  .refine((d) => Boolean(d.bill) || Boolean(d.admission), {
    message: 'Provide either a bill or an active admission',
  })
  .refine(
    (d) => d.type !== 'REFUND' || (d.reason && d.reason.trim().length >= 3),
    {
      message: 'A reason is required for refunds',
      path: ['reason'],
    }
  );

export function validate(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      return res.status(400).json({
        error: first?.message || 'Validation error',
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      });
    }
    req.body = parsed.data;
    next();
  };
}
