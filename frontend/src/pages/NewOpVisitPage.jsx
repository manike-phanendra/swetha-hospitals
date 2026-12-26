import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertTriangle, ArrowLeft } from 'lucide-react';
import { api, errorMessage, formatRupees, formatDateIST } from '../lib/api';
import { PageHeader, ErrorBanner, PatientPicker } from '../components/Ui';

const DEPARTMENTS = [
  'General Medicine',
  'Pediatrics',
  'Orthopedics',
  'Cardiology',
  'Gynecology',
  'ENT',
  'Dermatology',
];

export default function NewOpVisitPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialPatientId = params.get('patient');

  const [patient, setPatient] = useState(null);
  const [feePreview, setFeePreview] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    department: 'General Medicine',
    doctorName: 'Dr. Ananya Reddy',
    problem: '',
    systolic: '120',
    diastolic: '80',
    temperatureC: '36.8',
    pulse: '78',
    spo2: '98',
    weightKg: '65',
  });

  useEffect(() => {
    if (!initialPatientId) return;
    api
      .get(`/patients/${initialPatientId}`)
      .then(({ data }) => {
        setPatient(data.patient);
        setFeePreview(data.feePreview);
      })
      .catch((err) => setError(errorMessage(err)));
  }, [initialPatientId]);

  const selectPatient = async (p) => {
    setPatient(p);
    setFeePreview(null);
    setError('');
    if (!p) return;
    try {
      const { data } = await api.get('/op-visits/preview-fee', {
        params: { patient: p._id },
      });
      setFeePreview(data);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!patient) return setError('Select a patient first');
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/op-visits', {
        patient: patient._id,
        ...form,
      });
      if (data.visit.feePaise === 0) {
        navigate(`/receipt/${data.bill._id}`);
      } else {
        navigate(`/bills/${data.bill._id}`);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="New OP Visit Registration"
        subtitle="The server computes the OP fee using the 20-day IST revisit rule before confirming."
        actions={
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </Link>
        }
      />

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1: Patient */}
        <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
            1. Select Patient
          </h2>
          <PatientPicker selected={patient} onSelect={selectPatient} />

          {/* Server Fee Preview */}
          {feePreview && (
            <div
              className={`mt-4 rounded-xl border p-4 ${
                feePreview.hasPending
                  ? 'border-amber-300 bg-amber-50'
                  : feePreview.feePaise === 0
                    ? 'border-teal-300 bg-teal-50'
                    : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {feePreview.hasPending ? (
                    <AlertTriangle className="h-5 w-5 text-amber-600" />
                  ) : (
                    <CheckCircle2 className="h-5 w-5 text-teal-600" />
                  )}
                  <div>
                    <div className="text-sm font-bold text-slate-900">
                      Server Fee Quote: {formatRupees(feePreview.feePaise)}
                    </div>
                    <div className="text-xs text-slate-600">
                      Reason: {feePreview.reason.replaceAll('_', ' ')}
                      {feePreview.anchorOpNumber && (
                        <>
                          {' '}
                          · Last paid visit {feePreview.anchorOpNumber} on{' '}
                          {formatDateIST(feePreview.anchorVisitAt)}
                        </>
                      )}
                    </div>
                  </div>
                </div>
                {feePreview.feePaise === 0 && !feePreview.hasPending && (
                  <span className="rounded-full bg-teal-600 px-3 py-1 text-xs font-bold text-white">
                    FREE REVISIT
                  </span>
                )}
              </div>
              {feePreview.hasPending && (
                <p className="mt-2 text-xs font-semibold text-amber-900">
                  Blocked: This patient has an unpaid OP visit (
                  {feePreview.pendingVisit?.opNumber}). Please pay or cancel it
                  before registering another.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Step 2: Visit & Doctor */}
        <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200 space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            2. Department, Doctor & Chief Complaint
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Department *
              </label>
              <select
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
              >
                {DEPARTMENTS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Doctor Name *
              </label>
              <input
                type="text"
                required
                value={form.doctorName}
                onChange={(e) => setForm({ ...form, doctorName: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Presenting Problem / Complaint *
              </label>
              <textarea
                required
                rows={2}
                value={form.problem}
                onChange={(e) => setForm({ ...form, problem: e.target.value })}
                placeholder="e.g. Fever and cough for 2 days"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Step 3: Vitals */}
        <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200 space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            3. Vitals (Recorded at Reception)
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Systolic BP (mmHg) *
              </label>
              <input
                type="number"
                step="1"
                required
                value={form.systolic}
                onChange={(e) => setForm({ ...form, systolic: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Diastolic BP (mmHg) *
              </label>
              <input
                type="number"
                step="1"
                required
                value={form.diastolic}
                onChange={(e) => setForm({ ...form, diastolic: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Temperature (30–45 °C) *
              </label>
              <input
                type="number"
                step="0.1"
                min={30}
                max={45}
                required
                value={form.temperatureC}
                onChange={(e) =>
                  setForm({ ...form, temperatureC: e.target.value })
                }
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pulse (bpm) *
              </label>
              <input
                type="number"
                step="1"
                required
                value={form.pulse}
                onChange={(e) => setForm({ ...form, pulse: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                SpO2 (%) *
              </label>
              <input
                type="number"
                step="1"
                min={50}
                max={100}
                required
                value={form.spo2}
                onChange={(e) => setForm({ ...form, spo2: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Weight (kg) *
              </label>
              <input
                type="number"
                step="0.1"
                min={0.5}
                required
                value={form.weightKg}
                onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <button
            type="submit"
            disabled={saving || !patient || feePreview?.hasPending}
            className="rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-50"
          >
            {saving
              ? 'Creating Visit...'
              : feePreview?.feePaise === 0
                ? 'Confirm Free Revisit & Print Receipt'
                : `Create OP Visit & Proceed to Bill (${formatRupees(
                    feePreview?.feePaise ?? 20000
                  )})`}
          </button>
        </div>
      </form>
    </div>
  );
}
