import { Printer, Pill } from 'lucide-react';
import { Modal } from './Ui';

const money = (v) => `₹${Number(v || 0).toFixed(2)}`;

export function PharmacyReceiptModal({ bill, onClose }) {
  if (!bill) return null;

  return (
    <Modal
      open={Boolean(bill)}
      title={`Pharmacy Receipt — ${bill.billNumber}`}
      onClose={onClose}
      maxWidth="max-w-2xl"
    >
      <div className="print-sheet relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6">
        <div className="pointer-events-none select-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-25 text-6xl font-black tracking-[0.25em] text-amber-500/10">
          DEMO
        </div>

        <div className="relative flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Pill className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">
                SWETHA MEDICALS
              </h3>
              <p className="text-xs text-slate-600">
                Hospital Pharmacy Counter · Swetha Hospitals
              </p>
            </div>
          </div>
          <div className="text-right text-xs">
            <span className="inline-block rounded bg-amber-100 px-2 py-0.5 font-black text-amber-900">
              DEMO · GST INCLUSIVE
            </span>
            <div className="mt-1 font-mono text-sm font-bold text-slate-900">
              {bill.billNumber}
            </div>
            <div className="text-slate-500">{bill.billDate}</div>
          </div>
        </div>

        <div className="relative my-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs sm:grid-cols-3">
          <div>
            <div className="text-slate-500">Patient</div>
            <div className="font-bold text-slate-900">{bill.patientName}</div>
            {bill.patientId && (
              <div className="font-mono text-slate-600">{bill.patientId}</div>
            )}
          </div>
          <div>
            <div className="text-slate-500">Doctor</div>
            <div className="font-semibold text-slate-800">
              {bill.doctorName || '—'}
            </div>
            <div className="text-slate-500">Rx Date: {bill.prescriptionDate || '—'}</div>
          </div>
          <div>
            <div className="text-slate-500">Payment</div>
            <div className="font-bold text-emerald-700">
              PAID · DEMO {bill.paymentMethod}
            </div>
            <div className="text-slate-500">Staff: {bill.staffName}</div>
          </div>
        </div>

        <table className="relative w-full text-xs mb-4">
          <thead className="border-y border-slate-300 bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="py-2 px-2">Medicine / Batch</th>
              <th className="py-2 px-2 text-right">Qty</th>
              <th className="py-2 px-2 text-right">MRP</th>
              <th className="py-2 px-2 text-right">Disc%</th>
              <th className="py-2 px-2 text-right">GST%</th>
              <th className="py-2 px-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {(bill.items || []).map((it, idx) => (
              <tr key={idx}>
                <td className="py-2 px-2">
                  <div className="font-semibold text-slate-900">
                    {it.brandName} {it.strength}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {it.genericName} · Batch {it.batchNumber} · Exp {it.expiryDate}
                  </div>
                </td>
                <td className="py-2 px-2 text-right">{it.qty}</td>
                <td className="py-2 px-2 text-right">{money(it.mrp)}</td>
                <td className="py-2 px-2 text-right">{it.discountPct}%</td>
                <td className="py-2 px-2 text-right">{it.gstPct}%</td>
                <td className="py-2 px-2 text-right font-semibold">
                  {money(it.lineTotal)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="relative ml-auto max-w-xs space-y-1 text-xs border-t border-slate-300 pt-2">
          <div className="flex justify-between">
            <span className="text-slate-600">Subtotal (MRP)</span>
            <span>{money(bill.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Discount</span>
            <span>- {money(bill.totalDiscount)}</span>
          </div>
          <div className="flex justify-between text-slate-500">
            <span>Taxable Value</span>
            <span>{money(bill.totalTaxable)}</span>
          </div>
          <div className="flex justify-between text-slate-500">
            <span>Included GST (CGST+SGST)</span>
            <span>{money(bill.totalGst)}</span>
          </div>
          <div className="flex justify-between border-t border-slate-300 pt-1.5 text-sm font-extrabold text-slate-900">
            <span>Grand Total Payable</span>
            <span>{money(bill.grandTotal)}</span>
          </div>
        </div>

        <p className="relative mt-5 text-center text-[10px] text-slate-500">
          MRP is GST-inclusive. GST shown is extracted for reference. Fictional DEMO receipt.
        </p>
      </div>

      <div className="no-print mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
        >
          Close
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <Printer className="h-4 w-4" />
          Print Receipt
        </button>
      </div>
    </Modal>
  );
}
