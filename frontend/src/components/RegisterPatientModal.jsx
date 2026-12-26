import { useEffect, useState } from 'react';
import { api, errorMessage } from '../lib/api';
import { ErrorBanner, Modal } from './Ui';

const BLOOD_GROUPS = [
  'Unknown',
  'A+',
  'A-',
  'B+',
  'B-',
  'AB+',
  'AB-',
  'O+',
  'O-',
];

const EMPTY_FORM = {
  name: '',
  phone: '',
  dob: '',
  ageYears: '',
  gender: 'Female',
  address: '',
  bloodGroup: 'Unknown',
  emergencyName: '',
  emergencyPhone: '',
};

export function RegisterPatientModal({
  open,
  onClose,
  onCreated,
  initialQuery = '',
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const q = String(initialQuery || '').trim();
    setForm({
      ...EMPTY_FORM,
      phone: /^\d{10}$/.test(q) ? q : '',
      name: q && !/^\d+$/.test(q) ? q : '',
    });
    setFormError('');
  }, [open, initialQuery]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setFormError('');
    setSaving(true);
    try {
      const payload = {
        ...form,
        dob: form.dob || null,
        ageYears: form.ageYears === '' ? undefined : Number(form.ageYears),
      };
      const { data } = await api.post('/patients', payload);
      setForm(EMPTY_FORM);
      onCreated?.(data);
      onClose?.();
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Register New Patient"
      onClose={onClose}
      maxWidth="max-w-xl"
    >
      <ErrorBanner message={formError} onDismiss={() => setFormError('')} />
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Full Name *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Fictional demo name"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Phone (10 digits, shared OK) *
            </label>
            <input
              type="tel"
              required
              pattern="\d{10}"
              maxLength={10}
              value={form.phone}
              onChange={(e) =>
                setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })
              }
              placeholder="9876543210"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Gender *
            </label>
            <select
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
            >
              <option>Female</option>
              <option>Male</option>
              <option>Other</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Age (years) *
            </label>
            <input
              type="number"
              min={0}
              max={130}
              value={form.ageYears}
              onChange={(e) => setForm({ ...form, ageYears: e.target.value })}
              placeholder="e.g. 32"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Date of Birth (optional)
            </label>
            <input
              type="date"
              value={form.dob}
              onChange={(e) => setForm({ ...form, dob: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Blood Group
            </label>
            <select
              value={form.bloodGroup}
              onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
            >
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Emergency Contact Name
            </label>
            <input
              type="text"
              value={form.emergencyName}
              onChange={(e) =>
                setForm({ ...form, emergencyName: e.target.value })
              }
              placeholder="Relative / Guardian"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Emergency Phone (10 digits)
            </label>
            <input
              type="tel"
              maxLength={10}
              value={form.emergencyPhone}
              onChange={(e) =>
                setForm({
                  ...form,
                  emergencyPhone: e.target.value.replace(/\D/g, ''),
                })
              }
              placeholder="Optional"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm font-mono focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Address
            </label>
            <textarea
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Street, area, city"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {saving ? 'Registering...' : 'Register & Select Patient'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
