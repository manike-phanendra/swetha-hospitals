import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Printer, IndianRupee, RotateCcw, ArrowLeft, ShieldCheck } from 'lucide-react';
import {
  api,
  errorMessage,
  formatRupees,
  formatDateTimeIST,
  newRequestKey,
} from '../lib/api';
import { PageHeader, StatusBadge, ErrorBanner, Modal } from '../components/Ui';

export default function BillDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  // Payment form state (keeps requestKey across retries to prevent double charging!)
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('CASH');
  const [requestKey, setRequestKey] = useState(() => newRequestKey());

  // Refund modal
  const [refundOpen, setRefundOpen] = useState(false);
  const [refundRupees, setRefundRupees] = useState('');
  const [refundMethod, setRefundMethod] = useState('CASH');
  const [refundReason, setRefundReason] = useState('');
  const [refundKey, setRefundKey] = useState(() => newRequestKey());

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/bills/${id}`);
      setData(res.data);
      setPayAmount(
        res.data.balancePaise > 0 ? String(res.data.balancePaise / 100) : ''
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const handlePay = async (e) => {
    e.preventDefault();
    if (!data) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const amountPaise = Math.round(Number(payAmount) * 100);
      const res = await api.post('/payments', {
        requestKey,
        bill: data.bill._id,
        type: 'PAYMENT',
        method: payMethod,
        amountPaise,
      });
      setRequestKey(newRequestKey());
      setNotice(
        res.data.duplicate
          ? 'Duplicate click ignored — original payment returned.'
          : `DEMO ${payMethod} payment of ${formatRupees(amountPaise)} recorded.`
      );
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRefund = async (e) => {
    e.preventDefault();
    if (!data) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const amountPaise = Math.round(Number(refundRupees) * 100);
      await api.post('/payments', {
        requestKey: refundKey,
        bill: data.bill._id,
        type: 'REFUND',
        method: refundMethod,
        amountPaise,
        reason: refundReason,
      });
      setRefundOpen(false);
      setRefundReason('');
      setRefundRupees('');
      setRefundKey(newRequestKey());
      setNotice(`DEMO refund of ${formatRupees(amountPaise)} recorded.`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return <div className="p-8 text-sm text-slate-500">Loading bill...</div>;
  }
  if (!data) {
    return <ErrorBanner message={error || 'Bill not found'} />;
  }

  const { bill, payments, paidPaise, balancePaise, status } = data;

  return (
    <div className="max-w-4xl">
      <PageHeader
        title={`Bill ${bill.billNumber}`}
        subtitle={`Patient: ${bill.patient?.name} (${bill.patient?.patientId}) · Issued ${formatDateTimeIST(
          bill.createdAt
        )}`}
        actions={
          <>
            <StatusBadge status={status} />
            <Link
              to={`/patients/${bill.patient?._id}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700"
            >
              <ArrowLeft className="h-4 w-4" />
              Patient
            </Link>
            <Link
              to={`/receipt/${bill._id}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Printer className="h-4 w-4" />
              Print Receipt
            </Link>
          </>
        }
      />

      <ErrorBanner message={error} onDismiss={() => setError('')} />
      {notice && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      <div className="mb-4 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-xs text-slate-600">
        <ShieldCheck className="h-4 w-4 text-teal-700 shrink-0" />
        Issued bills are immutable and can never be edited or deleted. Corrections
        are recorded as separate <strong>REFUND</strong> entries with a reason.
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          {/* Lines */}
          <section className="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200 overflow-hidden">
            <div className="border-b border-slate-100 px-6 py-4 flex justify-between items-center">
              <span className="font-semibold text-slate-900">Bill Items</span>
              <span className="font-mono text-xs text-slate-500">
                {bill.opVisit?.opNumber ||
                  bill.admission?.ipNumber ||
                  bill.labOrder?.labNumber ||
                  ''}
              </span>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-6 py-3">Description</th>
                  <th className="px-3 py-3 text-right">Qty</th>
                  <th className="px-3 py-3 text-right">Rate</th>
                  <th className="px-6 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bill.lines.map((l, i) => (
                  <tr key={i}>
                    <td className="px-6 py-3 font-medium text-slate-900">
                      {l.label}
                    </td>
                    <td className="px-3 py-3 text-right">{l.qty}</td>
                    <td className="px-3 py-3 text-right">
                      {formatRupees(l.ratePaise)}
                    </td>
                    <td className="px-6 py-3 text-right font-semibold">
                      {formatRupees(l.amountPaise)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 border-t border-slate-200 text-sm">
                <tr>
                  <td colSpan={3} className="px-6 py-2.5 text-right font-medium text-slate-600">
                    Bill Total
                  </td>
                  <td className="px-6 py-2.5 text-right font-bold text-slate-900">
                    {formatRupees(bill.totalPaise)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={3} className="px-6 py-1.5 text-right font-medium text-emerald-700">
                    Net Paid
                  </td>
                  <td className="px-6 py-1.5 text-right font-bold text-emerald-700">
                    {formatRupees(paidPaise)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={3} className="px-6 py-2.5 text-right font-semibold text-slate-900">
                    Balance Due
                  </td>
                  <td
                    className={`px-6 py-2.5 text-right text-lg font-bold ${
                      balancePaise > 0 ? 'text-rose-600' : 'text-emerald-700'
                    }`}
                  >
                    {formatRupees(balancePaise)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </section>

          {/* Payment History */}
          <section className="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <span className="font-semibold text-slate-900">
                Payment & Refund History ({payments.length})
              </span>
              {paidPaise > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setRefundKey(newRequestKey());
                    setRefundRupees(String(paidPaise / 100));
                    setRefundOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Record Refund
                </button>
              )}
            </div>
            <div className="divide-y divide-slate-100">
              {payments.length === 0 && (
                <div className="p-6 text-xs text-slate-500">
                  No payments recorded on this bill yet.
                </div>
              )}
              {payments.map((p) => (
                <div
                  key={p._id}
                  className="px-6 py-3.5 flex items-center justify-between text-sm"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900">
                        {p.paymentNumber}
                      </span>
                      <StatusBadge status={p.type} />
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                        DEMO {p.method}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {formatDateTimeIST(p.createdAt)}
                      {p.reason ? ` · ${p.reason}` : ''}
                    </div>
                  </div>
                  <div
                    className={`font-bold ${
                      p.type === 'REFUND' ? 'text-rose-600' : 'text-emerald-700'
                    }`}
                  >
                    {p.type === 'REFUND' ? '-' : '+'}
                    {formatRupees(p.amountPaise)}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Record Payment Box */}
        <div className="space-y-4">
          {balancePaise > 0 ? (
            <form
              onSubmit={handlePay}
              className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200 space-y-4"
            >
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <IndianRupee className="h-4 w-4 text-teal-600" />
                Collect DEMO Payment
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900">
                Simulated payment only. Never collect card numbers, CVV, or UPI PINs.
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Amount (₹) — max {formatRupees(balancePaise)}
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  max={(balancePaise / 100).toFixed(2)}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Payment Method
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {['CASH', 'UPI', 'CARD'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPayMethod(m)}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        payMethod === m
                          ? 'border-teal-600 bg-teal-600 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-teal-600 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
              >
                {saving
                  ? 'Processing...'
                  : `Record DEMO ${payMethod} Payment`}
              </button>
            </form>
          ) : (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-6 text-center">
              <div className="text-sm font-bold text-emerald-900">
                {bill.totalPaise === 0 ? 'Zero-Charge Visit' : 'Bill Settled in Full'}
              </div>
              <p className="mt-1 text-xs text-emerald-700">
                Balance due is ₹0. You can print the receipt now.
              </p>
              <Link
                to={`/receipt/${bill._id}`}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                <Printer className="h-3.5 w-3.5" />
                Open Printable Receipt
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Refund Modal */}
      <Modal
        open={refundOpen}
        title={`Record DEMO Refund on ${bill.billNumber}`}
        onClose={() => setRefundOpen(false)}
      >
        <form onSubmit={handleRefund} className="space-y-4">
          <p className="text-xs text-slate-600">
            Maximum refundable amount: <strong>{formatRupees(paidPaise)}</strong>.
            Refunding an OP registration fee in full removes its 20-day free revisit
            window.
          </p>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Refund Amount (₹) *
            </label>
            <input
              type="number"
              min="1"
              step="0.01"
              max={(paidPaise / 100).toFixed(2)}
              required
              value={refundRupees}
              onChange={(e) => setRefundRupees(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Refund Method *
            </label>
            <select
              value={refundMethod}
              onChange={(e) => setRefundMethod(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="CASH">DEMO Cash</option>
              <option value="UPI">DEMO UPI</option>
              <option value="CARD">DEMO Card</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Reason (required) *
            </label>
            <textarea
              required
              minLength={3}
              rows={3}
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="e.g. Cancelled before sample collection / duplicate visit"
              className="w-full rounded-xl border border-slate-300 p-3 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRefundOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
            >
              {saving ? 'Recording...' : 'Confirm Refund'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
