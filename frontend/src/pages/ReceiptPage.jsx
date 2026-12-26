import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Printer, ArrowLeft, Hospital } from 'lucide-react';
import {
  api,
  errorMessage,
  formatRupees,
  formatDateTimeIST,
} from '../lib/api';
import { ErrorBanner } from '../components/Ui';

export default function ReceiptPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/bills/${id}/receipt`)
      .then((res) => setData(res.data))
      .catch((err) => setError(errorMessage(err)));
  }, [id]);

  if (error) return <ErrorBanner message={error} />;
  if (!data) return <div className="p-8 text-sm text-slate-500">Loading receipt...</div>;

  const { hospital, bill, payments, paidPaise, balancePaise, status } = data;

  return (
    <div className="max-w-3xl mx-auto">
      {/* Toolbar hidden on print */}
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Link
            to={`/bills/${bill._id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Bill
          </Link>
          <Link
            to={`/patients/${bill.patient?._id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700"
          >
            Patient Profile
          </Link>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          <Printer className="h-4 w-4" />
          Print Receipt
        </button>
      </div>

      {/* Printable sheet */}
      <div className="print-sheet relative overflow-hidden rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-200">
        {/* Large DEMO watermark */}
        <div className="pointer-events-none select-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-25 text-7xl font-black tracking-[0.25em] text-amber-500/15">
          DEMO
        </div>

        {/* Header */}
        <div className="relative flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Hospital className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-wide text-slate-900">
                {hospital.name}
              </h1>
              <p className="text-xs text-slate-600">{hospital.tagline}</p>
              <p className="text-[11px] text-slate-500">{hospital.address}</p>
            </div>
          </div>
          <div className="text-right">
            <div className="inline-block rounded-md border-2 border-amber-500 bg-amber-50 px-3 py-1 text-xs font-black tracking-widest text-amber-900">
              DEMO RECEIPT
            </div>
            <div className="mt-2 font-mono text-sm font-bold text-slate-900">
              {bill.billNumber}
            </div>
            <div className="text-xs text-slate-500">
              {formatDateTimeIST(bill.createdAt)}
            </div>
          </div>
        </div>

        {/* Patient & Reference Info */}
        <div className="relative my-5 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-3">
          <div>
            <div className="text-slate-500">Patient</div>
            <div className="mt-0.5 text-sm font-bold text-slate-900">
              {bill.patient?.name}
            </div>
            <div className="font-mono text-slate-600">
              {bill.patient?.patientId}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Phone / Age</div>
            <div className="mt-0.5 font-medium text-slate-800">
              {bill.patient?.phone}
            </div>
            <div className="text-slate-600">
              {bill.patient?.ageYears} yrs · {bill.patient?.gender}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Reference</div>
            {bill.opVisit && (
              <div className="mt-0.5 font-mono font-semibold text-slate-900">
                OP: {bill.opVisit.opNumber} (Token #{bill.opVisit.token})
              </div>
            )}
            {bill.admission && (
              <div className="mt-0.5 font-mono font-semibold text-slate-900">
                IP: {bill.admission.ipNumber}
              </div>
            )}
            {bill.labOrder && (
              <div className="mt-0.5 font-mono font-semibold text-slate-900">
                Lab: {bill.labOrder.labNumber}
              </div>
            )}
            <div className="mt-0.5 font-bold text-teal-800">
              Status: {status.replaceAll('_', ' ')}
            </div>
          </div>
        </div>

        {/* Itemized Lines */}
        <table className="relative w-full text-sm mb-6">
          <thead className="border-y border-slate-300 bg-slate-50 text-left text-xs font-semibold uppercase text-slate-600">
            <tr>
              <th className="py-2.5 px-3">Item Description</th>
              <th className="py-2.5 px-3 text-right">Qty</th>
              <th className="py-2.5 px-3 text-right">Rate</th>
              <th className="py-2.5 px-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {bill.lines.map((l, i) => (
              <tr key={i}>
                <td className="py-2.5 px-3 text-slate-900">{l.label}</td>
                <td className="py-2.5 px-3 text-right">{l.qty}</td>
                <td className="py-2.5 px-3 text-right">
                  {formatRupees(l.ratePaise)}
                </td>
                <td className="py-2.5 px-3 text-right font-semibold">
                  {formatRupees(l.amountPaise)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="relative ml-auto max-w-xs space-y-1.5 text-sm border-t border-slate-300 pt-3">
          <div className="flex justify-between">
            <span className="text-slate-600">Total Amount</span>
            <span className="font-bold text-slate-900">
              {formatRupees(bill.totalPaise)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-600">Net Paid</span>
            <span className="font-bold text-emerald-700">
              {formatRupees(paidPaise)}
            </span>
          </div>
          <div className="flex justify-between border-t border-slate-300 pt-1.5 text-base font-extrabold">
            <span>Balance Due</span>
            <span className={balancePaise > 0 ? 'text-rose-700' : 'text-emerald-700'}>
              {formatRupees(balancePaise)}
            </span>
          </div>
        </div>

        {/* Payments */}
        {payments.length > 0 && (
          <div className="relative mt-6 border-t border-slate-200 pt-4">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
              Simulated DEMO Payments / Refunds
            </div>
            <div className="space-y-1 text-xs">
              {payments.map((p) => (
                <div
                  key={p._id}
                  className="flex items-center justify-between text-slate-700"
                >
                  <span>
                    <span className="font-mono font-semibold">{p.paymentNumber}</span> ·{' '}
                    {p.type} · DEMO {p.method} · {formatDateTimeIST(p.createdAt)}
                  </span>
                  <span className="font-semibold">
                    {p.type === 'REFUND' ? '-' : ''}
                    {formatRupees(p.amountPaise)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {bill.balanceReason && (
          <div className="relative mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <strong>Balance reason:</strong> {bill.balanceReason}
          </div>
        )}

        {/* Footer */}
        <div className="relative mt-8 border-t border-dashed border-slate-300 pt-4 text-center text-[11px] text-slate-500">
          This is a computer-generated <strong>DEMO</strong> receipt using fictional
          patient data. Not valid for real clinical, tax, or legal purposes.
        </div>
      </div>
    </div>
  );
}
