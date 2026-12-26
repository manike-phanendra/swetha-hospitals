import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRightLeft,
  Pill,
  FlaskConical,
  IndianRupee,
  LogOut,
  Printer,
  Receipt,
  Ban,
} from 'lucide-react';
import {
  api,
  errorMessage,
  formatRupees,
  formatDateTimeIST,
  todayIST,
  newRequestKey,
  ROOM_LABELS,
} from '../lib/api';
import { PageHeader, StatusBadge, ErrorBanner, Modal } from '../components/Ui';

export default function AdmissionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [availableBeds, setAvailableBeds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  // Medication form
  const [medForm, setMedForm] = useState({
    date: todayIST(),
    medicine: '',
    dose: '',
    frequency: 'OD',
    quantity: '1',
    amountRupees: '',
  });

  // Void med modal
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState('');

  // Transfer modal
  const [transferOpen, setTransferOpen] = useState(false);
  const [transferBedId, setTransferBedId] = useState('');
  const [transferReason, setTransferReason] = useState('');

  // Advance payment modal
  const [advOpen, setAdvOpen] = useState(false);
  const [advRupees, setAdvRupees] = useState('');
  const [advMethod, setAdvMethod] = useState('CASH');
  const [advKey, setAdvKey] = useState(() => newRequestKey());

  // Discharge modal
  const [disOpen, setDisOpen] = useState(false);
  const [disPayRupees, setDisPayRupees] = useState('');
  const [disPayMethod, setDisPayMethod] = useState('CASH');
  const [disBalanceReason, setDisBalanceReason] = useState('');
  const [disPayKey, setDisPayKey] = useState(() => newRequestKey());

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [admRes, bedRes] = await Promise.all([
        api.get(`/admissions/${id}`),
        api.get('/beds', { params: { status: 'AVAILABLE' } }),
      ]);
      setData(admRes.data);
      setAvailableBeds(bedRes.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleAddMed = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const amountPaise = Math.round(Number(medForm.amountRupees) * 100);
      await api.post(`/admissions/${id}/medications`, {
        date: medForm.date,
        medicine: medForm.medicine,
        dose: medForm.dose,
        frequency: medForm.frequency,
        quantity: Number(medForm.quantity),
        amountPaise,
      });
      setMedForm({ ...medForm, medicine: '', dose: '', amountRupees: '', quantity: '1' });
      setNotice('Medication charge added to IP bill.');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleVoidMed = async (e) => {
    e.preventDefault();
    if (!voidTarget) return;
    setSaving(true);
    setError('');
    try {
      await api.post(`/admissions/${id}/medications/${voidTarget._id}/void`, {
        reason: voidReason,
      });
      setVoidTarget(null);
      setVoidReason('');
      setNotice('Medication entry voided (kept for audit trail).');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post(`/admissions/${id}/transfer`, {
        bed: transferBedId,
        reason: transferReason || 'Bed transfer',
      });
      setTransferOpen(false);
      setTransferBedId('');
      setTransferReason('');
      setNotice('Bed transferred. New bed rate applies from today (IST).');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAdvancePayment = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const amountPaise = Math.round(Number(advRupees) * 100);
      await api.post('/payments', {
        requestKey: advKey,
        admission: id,
        type: 'PAYMENT',
        method: advMethod,
        amountPaise,
        reason: 'IP advance payment',
      });
      setAdvOpen(false);
      setAdvRupees('');
      setAdvKey(newRequestKey());
      setNotice('DEMO advance payment recorded.');
      await load();
    } catch (err) {
      setError(errorMessage(err));
      // Keep the same requestKey on retry if network timed out!
    } finally {
      setSaving(false);
    }
  };

  const handleDischarge = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payPaise = disPayRupees ? Math.round(Number(disPayRupees) * 100) : 0;
      const payload = {
        balanceReason: disBalanceReason,
        ...(payPaise > 0
          ? {
              payment: {
                amountPaise: payPaise,
                method: disPayMethod,
                requestKey: disPayKey,
              },
            }
          : {}),
      };
      const res = await api.post(`/admissions/${id}/discharge`, payload);
      setDisOpen(false);
      navigate(`/receipt/${res.data.bill._id}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return <div className="p-8 text-sm text-slate-500">Loading admission...</div>;
  }
  if (!data) {
    return <ErrorBanner message={error || 'Admission not found'} />;
  }

  const {
    admission,
    roomLines,
    medEntries,
    labOrders,
    roomTotalPaise,
    medTotalPaise,
    labTotalPaise,
    totalPaise,
    paidPaise,
    balancePaise,
    payments,
    finalBill,
  } = data;

  const isActive = admission.status === 'ACTIVE';
  const currentStay = admission.stays[admission.stays.length - 1];
  const disPayPaise = disPayRupees ? Math.round(Number(disPayRupees) * 100) : 0;
  const projectedBalance = Math.max(0, balancePaise - disPayPaise);

  return (
    <div>
      <PageHeader
        title={`${admission.patient?.name} · ${admission.ipNumber}`}
        subtitle={`Admitted ${formatDateTimeIST(admission.admittedAt)}${
          admission.dischargedAt
            ? ` · Discharged ${formatDateTimeIST(admission.dischargedAt)}`
            : ''
        } · Bed ${currentStay?.bedCode} (${ROOM_LABELS[currentStay?.roomType] || ''})`}
        actions={
          <>
            <StatusBadge status={admission.status} />
            {isActive && (
              <>
                <Link
                  to={`/lab/new?patient=${admission.patient?._id}&admission=${admission._id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <FlaskConical className="h-4 w-4" />
                  Order IP Lab
                </Link>
                <button
                  type="button"
                  onClick={() => setTransferOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ArrowRightLeft className="h-4 w-4" />
                  Transfer Bed
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdvKey(newRequestKey());
                    setAdvRupees('');
                    setAdvOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-teal-700"
                >
                  <IndianRupee className="h-4 w-4" />
                  Advance Pay
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDisPayKey(newRequestKey());
                    setDisPayRupees('');
                    setDisBalanceReason('');
                    setDisOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
                >
                  <LogOut className="h-4 w-4" />
                  Discharge
                </button>
              </>
            )}
            {finalBill && (
              <>
                <Link
                  to={`/bills/${finalBill._id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700"
                >
                  <Receipt className="h-4 w-4" />
                  Final Bill
                </Link>
                <Link
                  to={`/receipt/${finalBill._id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white"
                >
                  <Printer className="h-4 w-4" />
                  Print Receipt
                </Link>
              </>
            )}
          </>
        }
      />

      <ErrorBanner message={error} onDismiss={() => setError('')} />
      {notice && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      {/* Top Financial Summary */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
          <div className="text-xs text-slate-500">Room Charges</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatRupees(roomTotalPaise)}
          </div>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
          <div className="text-xs text-slate-500">Medications</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatRupees(medTotalPaise)}
          </div>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
          <div className="text-xs text-slate-500">Lab Tests</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatRupees(labTotalPaise)}
          </div>
        </div>
        <div className="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200">
          <div className="text-xs text-slate-500">Total / Paid</div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatRupees(totalPaise)}
          </div>
          <div className="text-xs text-emerald-700 font-medium">
            Paid: {formatRupees(paidPaise)}
          </div>
        </div>
        <div
          className={`rounded-2xl p-4 shadow-xs ring-1 ${
            balancePaise > 0
              ? 'bg-rose-50 ring-rose-200'
              : 'bg-emerald-50 ring-emerald-200'
          }`}
        >
          <div className="text-xs text-slate-600">
            {isActive ? 'Interim Balance' : 'Final Balance'}
          </div>
          <div className="mt-1 text-xl font-bold text-slate-900">
            {formatRupees(balancePaise)}
          </div>
          <div className="text-[11px] text-slate-500">
            {isActive ? 'Preview only — not saved' : finalBill?.billNumber}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left column: Medication + Stay History + Labs */}
        <div className="lg:col-span-2 space-y-6">
          {/* Bed Stay History */}
          <section className="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200 overflow-hidden">
            <div className="border-b border-slate-100 px-6 py-4 font-semibold text-slate-900">
              Bed Stay History & Room Calculation
            </div>
            <div className="p-6 space-y-4">
              <div className="flex flex-wrap gap-2">
                {admission.stays.map((s, idx) => (
                  <div
                    key={s._id || idx}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs"
                  >
                    <span className="font-mono font-bold text-slate-900">
                      {s.bedCode}
                    </span>{' '}
                    <span className="text-slate-500">
                      ({formatRupees(s.ratePaise)}/day)
                    </span>
                    <div className="text-[11px] text-slate-500">
                      From {formatDateTimeIST(s.from)}
                    </div>
                  </div>
                ))}
              </div>
              <table className="w-full text-sm">
                <thead className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <tr>
                    <th className="py-2">Bed</th>
                    <th className="py-2 text-right">Days</th>
                    <th className="py-2 text-right">Rate</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {roomLines.map((l, i) => (
                    <tr key={i}>
                      <td className="py-2 font-medium">{l.label}</td>
                      <td className="py-2 text-right">{l.qty}</td>
                      <td className="py-2 text-right">{formatRupees(l.ratePaise)}</td>
                      <td className="py-2 text-right font-semibold">
                        {formatRupees(l.amountPaise)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-[11px] text-slate-500">
                Rule: Calendar days in IST. Admission day charged, discharge day not,
                minimum 1 day. Transfer day uses the new bed's rate.
              </p>
            </div>
          </section>

          {/* Daily Medication Charges */}
          <section className="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <Pill className="h-4 w-4 text-teal-600" />
                Daily Medication Charges (From Approved Order)
              </div>
            </div>

            {isActive && (
              <form
                onSubmit={handleAddMed}
                className="border-b border-slate-100 bg-slate-50/70 p-4 grid grid-cols-2 gap-3 sm:grid-cols-6"
              >
                <input
                  type="date"
                  required
                  value={medForm.date}
                  onChange={(e) => setMedForm({ ...medForm, date: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Medicine name *"
                  value={medForm.medicine}
                  onChange={(e) =>
                    setMedForm({ ...medForm, medicine: e.target.value })
                  }
                  className="sm:col-span-2 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Dose (e.g. 500mg)"
                  value={medForm.dose}
                  onChange={(e) => setMedForm({ ...medForm, dose: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                />
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  placeholder="Qty"
                  value={medForm.quantity}
                  onChange={(e) =>
                    setMedForm({ ...medForm, quantity: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                />
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  placeholder="Total ₹ *"
                  value={medForm.amountRupees}
                  onChange={(e) =>
                    setMedForm({ ...medForm, amountRupees: e.target.value })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                />
                <div className="col-span-2 sm:col-span-6 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-lg bg-teal-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                  >
                    {saving ? 'Adding...' : '+ Add Medication Charge'}
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5">Date</th>
                    <th className="px-3 py-2.5">Medicine</th>
                    <th className="px-3 py-2.5 text-right">Qty</th>
                    <th className="px-3 py-2.5 text-right">Amount</th>
                    <th className="px-5 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {medEntries.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-xs text-slate-500">
                        No medication entries added yet.
                      </td>
                    </tr>
                  )}
                  {medEntries.map((m) => (
                    <tr
                      key={m._id}
                      className={m.voided ? 'bg-slate-50 text-slate-400 line-through' : ''}
                    >
                      <td className="px-5 py-3 font-mono text-xs">{m.date}</td>
                      <td className="px-3 py-3">
                        <div className="font-medium">{m.medicine}</div>
                        {m.dose && <div className="text-xs">{m.dose}</div>}
                        {m.voided && (
                          <div className="text-[11px] no-underline text-rose-600 font-semibold">
                            VOIDED: {m.voidReason}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">{m.quantity}</td>
                      <td className="px-3 py-3 text-right font-semibold">
                        {formatRupees(m.amountPaise)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {isActive && !m.voided && (
                          <button
                            type="button"
                            onClick={() => {
                              setVoidTarget(m);
                              setVoidReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                          >
                            <Ban className="h-3 w-3" />
                            Void
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* IP Lab Orders */}
          <section className="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200 overflow-hidden">
            <div className="border-b border-slate-100 px-6 py-4 font-semibold text-slate-900">
              Linked Lab Orders ({labOrders.length})
            </div>
            <div className="divide-y divide-slate-100">
              {labOrders.length === 0 && (
                <div className="p-6 text-xs text-slate-500">
                  No IP lab orders added. Lab tests ordered for an admitted patient
                  are added once to the final bill.
                </div>
              )}
              {labOrders.map((o) => (
                <div
                  key={o._id}
                  className="px-6 py-3.5 flex items-center justify-between text-sm"
                >
                  <div>
                    <div className="font-mono text-xs font-semibold text-teal-700">
                      {o.labNumber}
                    </div>
                    <div className="text-slate-800">
                      {o.lines.map((l) => l.label.replace(/^Lab:\s*/, '')).join(', ')}
                    </div>
                    <div className="text-xs text-slate-500">By {o.prescribedBy}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">{formatRupees(o.totalPaise)}</div>
                    <StatusBadge status={o.status} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right column: Payment History */}
        <div className="space-y-6">
          <section className="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200 overflow-hidden">
            <div className="border-b border-slate-100 px-6 py-4 font-semibold text-slate-900">
              DEMO Payments & Advances
            </div>
            <div className="divide-y divide-slate-100">
              {payments.length === 0 && (
                <div className="p-6 text-xs text-slate-500">
                  No advance payments recorded yet.
                </div>
              )}
              {payments.map((p) => (
                <div key={p._id} className="px-6 py-3.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-slate-800">
                      {p.paymentNumber}
                    </span>
                    <StatusBadge status={p.type} />
                  </div>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                      DEMO {p.method} · {formatDateTimeIST(p.createdAt)}
                    </span>
                    <span className="font-bold text-slate-900">
                      {p.type === 'REFUND' ? '-' : ''}
                      {formatRupees(p.amountPaise)}
                    </span>
                  </div>
                  {p.reason && (
                    <div className="mt-0.5 text-[11px] text-slate-500">{p.reason}</div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {admission.balanceReason && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <div className="font-bold mb-1">Discharged with Balance Reason:</div>
              {admission.balanceReason}
            </div>
          )}
        </div>
      </div>

      {/* Void Medication Modal */}
      <Modal
        open={Boolean(voidTarget)}
        title={`Void Medication: ${voidTarget?.medicine || ''}`}
        onClose={() => setVoidTarget(null)}
      >
        <form onSubmit={handleVoidMed} className="space-y-4">
          <p className="text-sm text-slate-600">
            Medication entries are never deleted. Voiding keeps the record visible
            with an audit trail and excludes it from the final bill.
          </p>
          <textarea
            required
            minLength={3}
            rows={3}
            value={voidReason}
            onChange={(e) => setVoidReason(e.target.value)}
            placeholder="Reason for voiding this entry"
            className="w-full rounded-xl border border-slate-300 p-3 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setVoidTarget(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white"
            >
              Confirm Void
            </button>
          </div>
        </form>
      </Modal>

      {/* Transfer Bed Modal */}
      <Modal
        open={transferOpen}
        title="Transfer Bed"
        onClose={() => setTransferOpen(false)}
      >
        <form onSubmit={handleTransfer} className="space-y-4">
          <p className="text-xs text-slate-600">
            The current bed ({currentStay?.bedCode}) will move to{' '}
            <strong>CLEANING</strong>. On a transfer day, the new bed's rate applies.
          </p>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Target Available Bed *
            </label>
            <select
              required
              value={transferBedId}
              onChange={(e) => setTransferBedId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="">Select available bed...</option>
              {availableBeds.map((b) => (
                <option key={b._id} value={b._id}>
                  {b.bedCode} — {ROOM_LABELS[b.roomType]} ({b.floor} Floor ·{' '}
                  {formatRupees(b.ratePaise)}/day)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Reason
            </label>
            <input
              type="text"
              value={transferReason}
              onChange={(e) => setTransferReason(e.target.value)}
              placeholder="e.g. Upgraded to ICU / patient request"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTransferOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !transferBedId}
              className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? 'Transferring...' : 'Confirm Transfer'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Advance Payment Modal */}
      <Modal
        open={advOpen}
        title="Record DEMO Advance Payment"
        onClose={() => setAdvOpen(false)}
      >
        <form onSubmit={handleAdvancePayment} className="space-y-4">
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
            <strong>DEMO TRANSACTION:</strong> Do not collect real card numbers, CVV,
            or UPI PINs. Current running balance: {formatRupees(balancePaise)}.
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Amount (₹) *
            </label>
            <input
              type="number"
              min="1"
              step="0.01"
              max={(balancePaise / 100).toFixed(2)}
              required
              value={advRupees}
              onChange={(e) => setAdvRupees(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Method *
            </label>
            <select
              value={advMethod}
              onChange={(e) => setAdvMethod(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="CASH">DEMO Cash</option>
              <option value="UPI">DEMO UPI</option>
              <option value="CARD">DEMO Card</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAdvOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {saving ? 'Recording...' : 'Record DEMO Payment'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Discharge Modal */}
      <Modal
        open={disOpen}
        title="Confirm Discharge & Final Bill"
        onClose={() => setDisOpen(false)}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleDischarge} className="space-y-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-600">Room charges</span>
              <span className="font-medium">{formatRupees(roomTotalPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Medications</span>
              <span className="font-medium">{formatRupees(medTotalPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Lab tests</span>
              <span className="font-medium">{formatRupees(labTotalPaise)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 font-bold">
              <span>Final Bill Total</span>
              <span>{formatRupees(totalPaise)}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Advances Already Paid</span>
              <span>- {formatRupees(paidPaise)}</span>
            </div>
            <div className="flex justify-between text-rose-700 font-bold">
              <span>Current Balance Due</span>
              <span>{formatRupees(balancePaise)}</span>
            </div>
          </div>

          {balancePaise > 0 && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Collect DEMO Payment Now (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  max={(balancePaise / 100).toFixed(2)}
                  value={disPayRupees}
                  onChange={(e) => setDisPayRupees(e.target.value)}
                  placeholder="Optional"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Method
                </label>
                <select
                  value={disPayMethod}
                  onChange={(e) => setDisPayMethod(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="CASH">DEMO Cash</option>
                  <option value="UPI">DEMO UPI</option>
                  <option value="CARD">DEMO Card</option>
                </select>
              </div>
            </div>
          )}

          {projectedBalance > 0 && (
            <div>
              <label className="block text-sm font-medium text-rose-700 mb-1">
                Reason for Discharging with Balance ({formatRupees(projectedBalance)}) *
              </label>
              <textarea
                required
                minLength={3}
                rows={2}
                value={disBalanceReason}
                onChange={(e) => setDisBalanceReason(e.target.value)}
                placeholder="e.g. Family settling balance tomorrow / insurance pending"
                className="w-full rounded-xl border border-rose-300 p-3 text-sm"
              />
            </div>
          )}

          <p className="text-xs text-slate-500">
            Confirming issues the immutable final bill, sets admission to DISCHARGED,
            and moves bed <strong>{currentStay?.bedCode}</strong> to{' '}
            <strong>CLEANING</strong>.
          </p>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDisOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {saving ? 'Discharging...' : 'Confirm Discharge'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
