import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Search, AlertCircle, UserPlus } from 'lucide-react';
import { api } from '../lib/api';
import { RegisterPatientModal } from './RegisterPatientModal';

const BADGE_STYLES = {
  AVAILABLE: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  OCCUPIED: 'bg-rose-50 text-rose-700 ring-rose-200',
  CLEANING: 'bg-amber-50 text-amber-700 ring-amber-200',
  MAINTENANCE: 'bg-slate-100 text-slate-600 ring-slate-200',
  ACTIVE: 'bg-sky-50 text-sky-700 ring-sky-200',
  DISCHARGED: 'bg-slate-100 text-slate-700 ring-slate-200',
  CANCELLED: 'bg-rose-50 text-rose-700 ring-rose-200',
  PENDING_PAYMENT: 'bg-amber-50 text-amber-800 ring-amber-200',
  WAITING: 'bg-teal-50 text-teal-700 ring-teal-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  PAID: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  ZERO_CHARGE: 'bg-teal-50 text-teal-700 ring-teal-200',
  PARTIAL: 'bg-amber-50 text-amber-800 ring-amber-200',
  UNPAID: 'bg-rose-50 text-rose-700 ring-rose-200',
  ON_IP_BILL: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  SAMPLE_COLLECTED: 'bg-blue-50 text-blue-700 ring-blue-200',
  REPORTED: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  PAYMENT: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  REFUND: 'bg-rose-50 text-rose-700 ring-rose-200',
  NON_AC: 'bg-slate-100 text-slate-700 ring-slate-200',
  AC: 'bg-sky-50 text-sky-700 ring-sky-200',
  ICU: 'bg-purple-50 text-purple-700 ring-purple-200',
};

export function StatusBadge({ status, label }) {
  const cls = BADGE_STYLES[status] || 'bg-slate-100 text-slate-700 ring-slate-200';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset whitespace-nowrap ${cls}`}
    >
      {label || String(status || '').replaceAll('_', ' ')}
    </span>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onDismiss }) {
  if (!message) return null;
  return (
    <div className="mb-4 flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
      <div className="flex-1">{message}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="text-rose-500 hover:text-rose-700"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function Modal({ open, title, onClose, children, maxWidth = 'max-w-lg' }) {
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl ring-1 ring-slate-200`}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function PatientPicker({
  selected,
  onSelect,
  allowCreate = true,
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);

  useEffect(() => {
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const { data } = await api.get('/patients', { params: { q: query } });
        setResults(data);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [query]);

  if (selected) {
    return (
      <div className="flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50/70 p-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-semibold text-teal-800">
              {selected.patientId}
            </span>
            <span className="font-semibold text-slate-900">{selected.name}</span>
          </div>
          <div className="mt-0.5 text-xs text-slate-600">
            {selected.phone} · {selected.ageYears}y · {selected.gender} · Blood:{' '}
            {selected.bloodGroup || 'Unknown'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => onSelect(null)}
          className="rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs font-medium text-teal-700 hover:bg-teal-100"
        >
          Change
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search patient by ID (SWP-...), phone number, or name..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
          />
        </div>
        {allowCreate && (
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-teal-700 transition"
          >
            <UserPlus className="h-4 w-4" />
            New Patient
          </button>
        )}
      </div>
      <div className="max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
        {searching && (
          <div className="p-3 text-center text-xs text-slate-500">Searching...</div>
        )}
        {!searching && results.length === 0 && (
          <div className="p-5 text-center space-y-2.5">
            <div className="text-xs text-slate-500">
              No matching patients found{query ? ` for "${query}"` : ''}.
            </div>
            {allowCreate && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-3.5 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-100"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Register New Patient
              </button>
            )}
          </div>
        )}
        {!searching &&
          results.map((p) => (
            <button
              key={p._id}
              type="button"
              onClick={() => onSelect(p)}
              className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-slate-50"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-teal-700">
                    {p.patientId}
                  </span>
                  <span className="text-sm font-medium text-slate-900">{p.name}</span>
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  {p.phone} · {p.ageYears}y · {p.gender}
                </div>
              </div>
              <span className="text-xs font-semibold text-teal-700">Select →</span>
            </button>
          ))}
      </div>

      {allowCreate && (
        <RegisterPatientModal
          open={createOpen}
          initialQuery={query}
          onClose={() => setCreateOpen(false)}
          onCreated={(newPatient) => {
            setQuery('');
            onSelect(newPatient);
          }}
        />
      )}
    </div>
  );
}
