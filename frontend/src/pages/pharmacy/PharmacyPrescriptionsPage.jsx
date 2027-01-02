import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ShieldAlert, CheckCircle2, ShoppingCart } from 'lucide-react';
import { api, errorMessage, todayIST } from '../../lib/api';
import { ErrorBanner, Modal } from '../../components/Ui';

export default function PharmacyPrescriptionsPage() {
  const [list, setList] = useState([]);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    patientName: '',
    patientId: '',
    age: '',
    gender: 'Female',
    doctorName: '',
    prescriptionDate: todayIST(),
    checkWithDoctor: false,
    clarificationNote: '',
    medicineLine: '',
  });

  const load = async () => {
    try {
      const { data } = await api.get('/pharmacy/prescriptions');
      setList(data);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleDoctorCheck = async (rx) => {
    try {
      await api.patch(`/pharmacy/prescriptions/${rx._id}`, {
        checkWithDoctor: !rx.checkWithDoctor,
      });
      await load();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const items = form.medicineLine
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name) => ({ medicineName: name, quantity: 1, unclear: form.checkWithDoctor }));
      await api.post('/pharmacy/prescriptions', {
        ...form,
        items,
      });
      setOpen(false);
      setForm({
        patientName: '',
        patientId: '',
        age: '',
        gender: 'Female',
        doctorName: '',
        prescriptionDate: todayIST(),
        checkWithDoctor: false,
        clarificationNote: '',
        medicineLine: '',
      });
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Paper Prescriptions Log
          </h1>
          <p className="text-sm text-slate-500">
            Manual entry log with "Check with doctor" billing block safety flag.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 px-4 py-2.5 text-sm font-bold text-white shadow-md"
        >
          <Plus className="h-4 w-4" />
          Log Prescription
        </button>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {list.map((rx) => (
          <div
            key={rx._id}
            className={`glass-card rounded-3xl p-5 space-y-3 border-2 ${
              rx.checkWithDoctor ? 'border-rose-300 bg-rose-50/40' : 'border-white'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-bold text-base text-slate-900">
                  {rx.patientName}{' '}
                  {rx.patientId && (
                    <span className="font-mono text-xs text-slate-500">
                      ({rx.patientId})
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-600">
                  {rx.doctorName} · {rx.prescriptionDate}
                </div>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  rx.status === 'Dispensed'
                    ? 'bg-emerald-100 text-emerald-700'
                    : rx.status === 'Partly Dispensed'
                      ? 'bg-sky-100 text-sky-700'
                      : 'bg-amber-100 text-amber-800'
                }`}
              >
                {rx.status}
              </span>
            </div>

            {rx.checkWithDoctor && (
              <div className="rounded-xl bg-rose-100 border border-rose-200 p-3 text-xs text-rose-900 flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
                <div>
                  <span className="font-bold">CHECK WITH DOCTOR: </span>
                  {rx.clarificationNote || 'Unclear handwriting — verify before dispensing.'}
                </div>
              </div>
            )}

            <div className="space-y-1 text-xs">
              {(rx.items || []).map((it, idx) => (
                <div
                  key={idx}
                  className="flex justify-between rounded-lg bg-slate-50 px-3 py-1.5"
                >
                  <span className="font-semibold text-slate-800">
                    {it.medicineName} {it.strength || ''}
                  </span>
                  <span className="text-slate-500">
                    {it.dosage || ''} {it.frequency || ''} (Qty {it.quantity || 1})
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => toggleDoctorCheck(rx)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {rx.checkWithDoctor ? 'Clear Doctor Flag' : 'Flag Check w/ Doctor'}
              </button>

              {rx.status !== 'Dispensed' && !rx.checkWithDoctor && (
                <Link
                  to={`/pharmacy/billing?rx=${rx._id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <ShoppingCart className="h-3.5 w-3.5" />
                  Send to Billing
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>

      <Modal
        open={open}
        title="Log Paper Prescription"
        onClose={() => setOpen(false)}
      >
        <form onSubmit={handleAdd} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              placeholder="Patient Name *"
              value={form.patientName}
              onChange={(e) => setForm({ ...form, patientName: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              placeholder="Patient ID (optional)"
              value={form.patientId}
              onChange={(e) => setForm({ ...form, patientId: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
            />
            <input
              required
              placeholder="Doctor Name *"
              value={form.doctorName}
              onChange={(e) => setForm({ ...form, doctorName: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="date"
              value={form.prescriptionDate}
              onChange={(e) =>
                setForm({ ...form, prescriptionDate: e.target.value })
              }
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <input
            placeholder="Medicines (comma separated, e.g. Paracetamol, Pantoprazole)"
            value={form.medicineLine}
            onChange={(e) => setForm({ ...form, medicineLine: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <label className="flex items-center gap-2 text-xs font-semibold text-rose-700">
            <input
              type="checkbox"
              checked={form.checkWithDoctor}
              onChange={(e) =>
                setForm({ ...form, checkWithDoctor: e.target.checked })
              }
            />
            Flag "Check with doctor" (blocks billing until cleared)
          </label>
          {form.checkWithDoctor && (
            <textarea
              rows={2}
              placeholder="Clarification note for doctor..."
              value={form.clarificationNote}
              onChange={(e) =>
                setForm({ ...form, clarificationNote: e.target.value })
              }
              className="w-full rounded-xl border border-rose-300 p-2.5 text-sm"
            />
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white"
            >
              {saving ? 'Saving...' : 'Save Prescription'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
