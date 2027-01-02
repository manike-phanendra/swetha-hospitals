import { useEffect, useState } from 'react';
import { api, errorMessage } from '../../lib/api';
import { ErrorBanner } from '../../components/Ui';

const TABS = [
  { key: 'all', label: 'All Alerts' },
  { key: 'expired', label: 'Expired (Blocked)' },
  { key: '30', label: '≤ 30 Days' },
  { key: '60', label: '≤ 60 Days' },
  { key: '90', label: '≤ 90 Days' },
];

export default function PharmacyExpiryPage() {
  const [medicines, setMedicines] = useState([]);
  const [tab, setTab] = useState('all');
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/pharmacy/medicines')
      .then(({ data }) => setMedicines(data))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  const rows = [];
  for (const m of medicines) {
    for (const b of m.batches || []) {
      if (b.qty <= 0 || b.expiry.bucket === 'ok') continue;
      rows.push({
        medId: m._id,
        brandName: m.brandName,
        genericName: m.genericName,
        strength: m.strength,
        supplier: m.supplier,
        ...b,
      });
    }
  }
  rows.sort((a, b) => a.expiry.days - b.expiry.days);
  const filtered =
    tab === 'all' ? rows : rows.filter((r) => r.expiry.bucket === tab);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Expiry Management
        </h1>
        <p className="text-sm text-slate-500">
          Expired batches are strictly blocked from billing. Short-dated batches
          are picked first (FEFO).
        </p>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
              tab === t.key
                ? 'bg-slate-900 text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {t.label} (
            {t.key === 'all'
              ? rows.length
              : rows.filter((r) => r.expiry.bucket === t.key).length}
            )
          </button>
        ))}
      </div>

      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Medicine</th>
                <th className="px-4 py-3.5">Batch</th>
                <th className="px-4 py-3.5">Expiry Date</th>
                <th className="px-4 py-3.5 text-right">Qty</th>
                <th className="px-5 py-3.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r, i) => (
                <tr key={i}>
                  <td className="px-5 py-3.5">
                    <div className="font-bold text-slate-900">
                      {r.brandName} {r.strength}
                    </div>
                    <div className="text-xs text-slate-500">
                      {r.genericName} · {r.supplier}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs">{r.batchNumber}</td>
                  <td className="px-4 py-3.5 font-mono text-xs">{r.expiryDate}</td>
                  <td className="px-4 py-3.5 text-right font-bold">{r.qty}</td>
                  <td className="px-5 py-3.5 text-right">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        r.expiry.bucket === 'expired'
                          ? 'bg-rose-100 text-rose-700'
                          : r.expiry.bucket === '30'
                            ? 'bg-orange-100 text-orange-800'
                            : r.expiry.bucket === '60'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-yellow-100 text-yellow-800'
                      }`}
                    >
                      {r.expiry.bucket === 'expired'
                        ? `Expired (${Math.abs(r.expiry.days)}d ago)`
                        : `${r.expiry.days}d remaining`}
                    </span>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-xs text-slate-500">
                    No batches in this expiry bucket.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
