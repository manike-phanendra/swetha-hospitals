import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Stethoscope,
  Building2,
  FlaskConical,
  Phone,
  MapPin,
  Droplet,
  Receipt,
  CheckCircle2,
  AlertTriangle,
  Printer,
} from 'lucide-react';
import {
  api,
  errorMessage,
  formatRupees,
  formatDateIST,
  formatDateTimeIST,
} from '../lib/api';
import { PageHeader, StatusBadge, ErrorBanner, Modal } from '../components/Ui';

export default function PatientDetailPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelLab, setCancelLab] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/patients/${id}`);
      setData(res.data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const handleCancelLab = async (e) => {
    e.preventDefault();
    if (!cancelLab) return;
    setSaving(true);
    try {
      const res = await api.post(`/lab-orders/${cancelLab._id}/cancel`, {
        reason: cancelReason,
      });
      setCancelLab(null);
      setCancelReason('');
      await load();
      if (res.data.needsRefund) {
        setError(
          `Lab order cancelled. It had a payment of ${formatRupees(
            res.data.paidPaise
          )} — open its bill to record a REFUND with a reason.`
        );
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) {
    return <div className="p-8 text-sm text-slate-500">Loading patient profile...</div>;
  }

  if (!data) {
    return <ErrorBanner message={error || 'Patient not found'} />;
  }

  const { patient, opVisits, admissions, labOrders, bills, feePreview } = data;
  const activeAdmission = admissions.find((a) => a.status === 'ACTIVE');

  return (
    <div>
      <PageHeader
        title={patient.name}
        subtitle={`Patient ID: ${patient.patientId} · Registered ${formatDateIST(
          patient.createdAt
        )}`}
        actions={
          <>
            <Link
              to={`/op/new?patient=${patient._id}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
            >
              <Stethoscope className="h-4 w-4" />
              New OP Visit
            </Link>
            {activeAdmission ? (
              <Link
                to={`/admissions/${activeAdmission._id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700"
              >
                <Building2 className="h-4 w-4" />
                Open Active IP ({activeAdmission.ipNumber})
              </Link>
            ) : (
              <Link
                to={`/ip/new?patient=${patient._id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <Building2 className="h-4 w-4" />
                Admit to IP
              </Link>
            )}
            <Link
              to={`/lab/new?patient=${patient._id}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FlaskConical className="h-4 w-4" />
              Order Lab
            </Link>
          </>
        }
      />

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {/* Demographics & 20-Day Revisit Banner */}
      <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 text-sm">
            <div>
              <div className="text-xs text-slate-500">Age / Gender</div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {patient.ageYears} yrs · {patient.gender}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 flex items-center gap-1">
                <Phone className="h-3 w-3" /> Phone
              </div>
              <div className="mt-0.5 font-mono font-semibold text-slate-900">
                {patient.phone}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 flex items-center gap-1">
                <Droplet className="h-3 w-3" /> Blood Group
              </div>
              <div className="mt-0.5 font-semibold text-slate-900">
                {patient.bloodGroup || 'Unknown'}
              </div>
            </div>
            <div className="sm:col-span-2">
              <div className="text-xs text-slate-500 flex items-center gap-1">
                <MapPin className="h-3 w-3" /> Address
              </div>
              <div className="mt-0.5 text-slate-800">{patient.address || '—'}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Emergency Contact</div>
              <div className="mt-0.5 text-slate-800">
                {patient.emergencyName || '—'}{' '}
                {patient.emergencyPhone ? `(${patient.emergencyPhone})` : ''}
              </div>
            </div>
          </div>
        </div>

        {/* Live Server OP Fee Status */}
        <div
          className={`rounded-2xl p-6 shadow-xs ring-1 ${
            feePreview.hasPending
              ? 'bg-amber-50 ring-amber-200'
              : feePreview.feePaise === 0
                ? 'bg-teal-50 ring-teal-200'
                : 'bg-slate-50 ring-slate-200'
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-700">
            {feePreview.hasPending ? (
              <AlertTriangle className="h-4 w-4 text-amber-600" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-teal-600" />
            )}
            Next OP Registration Fee
          </div>
          <div className="mt-2 text-3xl font-bold text-slate-900">
            {formatRupees(feePreview.feePaise)}
          </div>
          <div className="mt-1 text-xs font-medium text-slate-700">
            {feePreview.reason.replaceAll('_', ' ')}
          </div>
          {feePreview.anchorOpNumber && (
            <div className="mt-2 text-xs text-slate-600">
              Anchor paid visit: <span className="font-mono">{feePreview.anchorOpNumber}</span>{' '}
              ({formatDateIST(feePreview.anchorVisitAt)})
            </div>
          )}
          {feePreview.hasPending && (
            <div className="mt-2 rounded-lg bg-amber-100 px-2.5 py-1.5 text-xs text-amber-900">
              Unpaid OP visit <span className="font-mono">{feePreview.pendingVisit?.opNumber}</span>{' '}
              must be paid or cancelled first.
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* OP Timeline */}
        <section className="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200 overflow-hidden">
          <div className="border-b border-slate-100 px-6 py-4 font-semibold text-slate-900">
            OP Visits ({opVisits.length})
          </div>
          <div className="divide-y divide-slate-100">
            {opVisits.length === 0 && (
              <div className="p-6 text-sm text-slate-500">No OP visits yet.</div>
            )}
            {opVisits.map((v) => (
              <div key={v._id} className="px-6 py-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-semibold text-teal-700">
                      {v.opNumber} · Token #{v.token}
                    </div>
                    <div className="mt-0.5 text-sm font-medium text-slate-900">
                      {v.problem}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {v.doctorName} ({v.department}) · {formatDateTimeIST(v.visitAt)}
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      Fee: <strong>{formatRupees(v.feePaise)}</strong> ({v.feeReason?.replaceAll('_', ' ')})
                      {v.refunded && (
                        <span className="ml-2 text-rose-600 font-semibold">REFUNDED</span>
                      )}
                    </div>
                  </div>
                  <StatusBadge status={v.status} />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* IP Admissions */}
        <section className="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200 overflow-hidden">
          <div className="border-b border-slate-100 px-6 py-4 font-semibold text-slate-900">
            IP Admissions ({admissions.length})
          </div>
          <div className="divide-y divide-slate-100">
            {admissions.length === 0 && (
              <div className="p-6 text-sm text-slate-500">No IP admissions yet.</div>
            )}
            {admissions.map((a) => (
              <Link
                key={a._id}
                to={`/admissions/${a._id}`}
                className="block px-6 py-4 hover:bg-slate-50"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-semibold text-indigo-700">
                      {a.ipNumber}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600">
                      Admitted: {formatDateTimeIST(a.admittedAt)}
                    </div>
                    {a.dischargedAt && (
                      <div className="text-xs text-slate-500">
                        Discharged: {formatDateTimeIST(a.dischargedAt)}
                      </div>
                    )}
                    <div className="mt-1 text-xs text-slate-500">
                      Beds: {a.stays.map((s) => s.bedCode).join(' → ')}
                    </div>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Lab Orders */}
        <section className="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200 overflow-hidden">
          <div className="border-b border-slate-100 px-6 py-4 font-semibold text-slate-900">
            Lab Orders ({labOrders.length})
          </div>
          <div className="divide-y divide-slate-100">
            {labOrders.length === 0 && (
              <div className="p-6 text-sm text-slate-500">No lab orders yet.</div>
            )}
            {labOrders.map((l) => (
              <div key={l._id} className="px-6 py-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-semibold text-teal-700">
                      {l.labNumber}
                    </div>
                    <div className="mt-0.5 text-sm text-slate-800">
                      {l.lines.map((line) => line.label.replace(/^Lab:\s*/, '')).join(', ')}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      By {l.prescribedBy} · {formatRupees(l.totalPaise)}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <StatusBadge status={l.status} />
                    {['PENDING_PAYMENT', 'PAID', 'ON_IP_BILL'].includes(l.status) && (
                      <button
                        type="button"
                        onClick={() => {
                          setCancelLab(l);
                          setCancelReason('');
                        }}
                        className="text-xs font-medium text-rose-600 hover:underline"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Bills */}
        <section className="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200 overflow-hidden">
          <div className="border-b border-slate-100 px-6 py-4 font-semibold text-slate-900">
            Bills & Receipts ({bills.length})
          </div>
          <div className="divide-y divide-slate-100">
            {bills.length === 0 && (
              <div className="p-6 text-sm text-slate-500">No bills issued yet.</div>
            )}
            {bills.map((b) => (
              <div key={b._id} className="px-6 py-4 flex items-center justify-between gap-3">
                <div>
                  <div className="font-mono text-xs font-semibold text-slate-900">
                    {b.billNumber}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    Total {formatRupees(b.totalPaise)} · Paid {formatRupees(b.paidPaise)} · Bal{' '}
                    <span className={b.balancePaise > 0 ? 'text-rose-600 font-semibold' : ''}>
                      {formatRupees(b.balancePaise)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={b.status} />
                  <Link
                    to={`/bills/${b._id}`}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100"
                    title="View Bill / Record Payment"
                  >
                    <Receipt className="h-4 w-4" />
                  </Link>
                  <Link
                    to={`/receipt/${b._id}`}
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-700 hover:bg-slate-100"
                    title="Print Receipt"
                  >
                    <Printer className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <Modal
        open={Boolean(cancelLab)}
        title={`Cancel Lab Order ${cancelLab?.labNumber || ''}`}
        onClose={() => setCancelLab(null)}
      >
        <form onSubmit={handleCancelLab} className="space-y-4">
          <p className="text-sm text-slate-600">
            Lab orders can only be cancelled before the sample is taken. If already
            paid, record a REFUND with a reason on the bill afterward.
          </p>
          <textarea
            required
            minLength={3}
            rows={3}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Reason for cancellation"
            className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCancelLab(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
            >
              Keep
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {saving ? 'Cancelling...' : 'Confirm Cancel'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
