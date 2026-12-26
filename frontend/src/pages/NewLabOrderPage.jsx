import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { FlaskConical, ArrowLeft } from 'lucide-react';
import {
  api,
  errorMessage,
  formatRupees,
  formatDateTimeIST,
} from '../lib/api';
import { PageHeader, ErrorBanner, PatientPicker } from '../components/Ui';

export default function NewLabOrderPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initPatient = params.get('patient');
  const initAdmission = params.get('admission');

  const [patient, setPatient] = useState(null);
  const [opVisits, setOpVisits] = useState([]);
  const [admissions, setAdmissions] = useState([]);
  const [tests, setTests] = useState([]);
  const [targetType, setTargetType] = useState(initAdmission ? 'IP' : 'OP');
  const [targetId, setTargetId] = useState(initAdmission || '');
  const [selectedTestIds, setSelectedTestIds] = useState([]);
  const [prescribedBy, setPrescribedBy] = useState('Dr. Ananya Reddy');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/lab-tests')
      .then(({ data }) => setTests(data))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  const loadPatientContext = async (pId) => {
    try {
      const { data } = await api.get(`/patients/${pId}`);
      setPatient(data.patient);
      const openOps = data.opVisits.filter((v) => v.status !== 'CANCELLED');
      const activeAdms = data.admissions.filter((a) => a.status === 'ACTIVE');
      setOpVisits(openOps);
      setAdmissions(activeAdms);

      if (initAdmission && activeAdms.some((a) => a._id === initAdmission)) {
        setTargetType('IP');
        setTargetId(initAdmission);
      } else if (openOps.length > 0) {
        setTargetType('OP');
        setTargetId(openOps[0]._id);
      } else if (activeAdms.length > 0) {
        setTargetType('IP');
        setTargetId(activeAdms[0]._id);
      } else {
        setTargetId('');
      }
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  useEffect(() => {
    if (initPatient) loadPatientContext(initPatient);
  }, [initPatient]);

  const handleSelectPatient = (p) => {
    if (!p) {
      setPatient(null);
      setOpVisits([]);
      setAdmissions([]);
      setTargetId('');
      return;
    }
    loadPatientContext(p._id);
  };

  const toggleTest = (id) => {
    setSelectedTestIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedTotal = tests
    .filter((t) => selectedTestIds.includes(t._id))
    .reduce((sum, t) => sum + t.pricePaise, 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!patient) return setError('Select a patient');
    if (!targetId) return setError('Select an OP visit or active IP admission');
    if (!selectedTestIds.length) return setError('Select at least one lab test');
    setSaving(true);
    setError('');
    try {
      const payload = {
        prescribedBy,
        testIds: selectedTestIds,
        ...(targetType === 'OP' ? { opVisit: targetId } : { admission: targetId }),
      };
      const { data } = await api.post('/lab-orders', payload);
      if (targetType === 'OP' && data.bill) {
        navigate(`/bills/${data.bill._id}`);
      } else {
        navigate(`/admissions/${targetId}`);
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
        title="Order Lab Tests"
        subtitle="Prices come directly from the hospital price list on the server. OP lab charges are separate from the 20-day free revisit."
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
        <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
            1. Select Patient
          </h2>
          <PatientPicker selected={patient} onSelect={handleSelectPatient} />
        </div>

        {patient && (
          <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200 space-y-4">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              2. Link to OP Visit or Active IP Admission
            </h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setTargetType('OP');
                  setTargetId(opVisits[0]?._id || '');
                }}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  targetType === 'OP'
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                OP Visit ({opVisits.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setTargetType('IP');
                  setTargetId(admissions[0]?._id || '');
                }}
                className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                  targetType === 'IP'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                Active IP Admission ({admissions.length})
              </button>
            </div>

            {targetType === 'OP' ? (
              opVisits.length === 0 ? (
                <p className="text-xs text-amber-700">
                  No open OP visits for this patient. Create an OP visit first.
                </p>
              ) : (
                <select
                  required
                  value={targetId}
                  onChange={(e) => setTargetId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                >
                  {opVisits.map((v) => (
                    <option key={v._id} value={v._id}>
                      {v.opNumber} — {v.doctorName} ({formatDateTimeIST(v.visitAt)})
                    </option>
                  ))}
                </select>
              )
            ) : admissions.length === 0 ? (
              <p className="text-xs text-amber-700">
                No active IP admission for this patient.
              </p>
            ) : (
              <select
                required
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              >
                {admissions.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.ipNumber} — Admitted {formatDateTimeIST(a.admittedAt)}
                  </option>
                ))}
              </select>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Prescribing Doctor *
              </label>
              <input
                type="text"
                required
                value={prescribedBy}
                onChange={(e) => setPrescribedBy(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
          </div>
        )}

        <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              3. Select Lab Tests (Price List)
            </h2>
            <span className="text-sm font-bold text-slate-900">
              Total: {formatRupees(selectedTotal)}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {tests.map((t) => {
              const checked = selectedTestIds.includes(t._id);
              return (
                <label
                  key={t._id}
                  className={`flex cursor-pointer items-center justify-between rounded-xl border-2 p-3.5 transition ${
                    checked
                      ? 'border-teal-600 bg-teal-50/70'
                      : 'border-slate-200 hover:border-teal-200'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleTest(t._id)}
                      className="h-4 w-4 rounded text-teal-600 focus:ring-teal-500"
                    />
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        {t.name}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {t.code}
                      </div>
                    </div>
                  </div>
                  <span className="font-semibold text-sm text-slate-800">
                    {formatRupees(t.pricePaise)}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || !patient || !targetId || !selectedTestIds.length}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-teal-700 disabled:opacity-50"
          >
            <FlaskConical className="h-4 w-4" />
            {saving
              ? 'Creating Order...'
              : targetType === 'OP'
                ? `Create Lab Bill & Pay (${formatRupees(selectedTotal)})`
                : `Add Tests to IP Bill (${formatRupees(selectedTotal)})`}
          </button>
        </div>
      </form>
    </div>
  );
}
