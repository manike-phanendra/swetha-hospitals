export const TZ = 'Asia/Kolkata';
export const OP_FEE_PAISE = 20000;
export const FREE_WINDOW_DAYS = 20; // the paid day is day 1
export const RATES = {
  NON_AC: 150000,
  AC: 200000,
  ICU: 200000,
};

// 'YYYY-MM-DD' as seen on a calendar in the hospital (IST)
export const localDate = (d = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(d));

// UTC bounds [start, end) for a calendar date 'YYYY-MM-DD' in IST (+05:30)
export function istDayRangeUtc(dateStr = localDate()) {
  const start = new Date(`${dateStr}T00:00:00.000+05:30`);
  const end = new Date(start.getTime() + 86400000);
  return { start, end };
}

const dayNumber = (d) => Date.parse(localDate(d)) / 86400000;
export const dayDiff = (from, to) => dayNumber(to) - dayNumber(from);

// anchorDate = date of the last PAID, chargeable, not-cancelled, not-fully-refunded OP visit
export function opFee(anchorDate, visitDate) {
  if (!anchorDate) return { feePaise: OP_FEE_PAISE, reason: 'NEW' };
  const diff = dayDiff(anchorDate, visitDate);
  if (diff >= 0 && diff < FREE_WINDOW_DAYS) {
    return { feePaise: 0, reason: `FREE_REVISIT_DAY_${diff + 1}` };
  }
  return { feePaise: OP_FEE_PAISE, reason: 'WINDOW_EXPIRED' };
}

// stays: [{ from, bedCode, ratePaise }] oldest first; one entry per bed.
// Admission date is charged, discharge date is not, minimum 1 day.
// On a transfer day the new bed's rate applies.
export function roomCharges(stays, until) {
  if (!stays?.length) return [];
  const start = stays[0].from;
  const days = Math.max(1, dayDiff(start, until));
  const lines = new Map();
  for (let i = 0; i < days; i++) {
    const day = dayNumber(start) + i;
    const s = stays.findLast((x) => dayNumber(x.from) <= day) ?? stays[0];
    const key = `${s.bedCode}@${s.ratePaise}`;
    const line = lines.get(key) ?? {
      label: `Bed ${s.bedCode}`,
      qty: 0,
      ratePaise: s.ratePaise,
    };
    line.qty += 1;
    lines.set(key, line);
  }
  return [...lines.values()].map((l) => ({
    ...l,
    amountPaise: l.qty * l.ratePaise,
  }));
}

export const total = (lines) => lines.reduce((t, l) => t + l.amountPaise, 0);

// prices come from the database, never from the browser
export function labLines(tests) {
  if (!tests.length) throw new Error('Select at least one test');
  return tests.map((t) => ({
    label: `Lab: ${t.name}`,
    qty: 1,
    ratePaise: t.pricePaise,
    amountPaise: t.pricePaise,
  }));
}

export function netPaidPaise(payments = []) {
  return payments.reduce(
    (sum, p) => sum + (p.type === 'REFUND' ? -p.amountPaise : p.amountPaise),
    0
  );
}
