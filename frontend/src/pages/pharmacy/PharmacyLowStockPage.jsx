import { useEffect, useState } from 'react';
import { PackagePlus } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { ErrorBanner, Modal } from '../../components/Ui';

export default function PharmacyLowStockPage() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [target, setTarget] = useState(null);
  const [form, setForm] = useState({ batchNumber: '', expiryDate: '', qty: '' });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const { data } = await api.get('/pharmacy/medicines');
      setItems(data.filter((m) => m.isLowStock));
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleRestock = async (e) => {
    e.preventDefault();
    if (!target) return;
    setSaving(true);
    try {
      await api.post(`/pharmacy/medicines/${target._id}/batches`, form);
      setTarget(null);
      setForm({ batchNumber: '', expiryDate: '', qty: '' });
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Low Stock Management
        </h1>
        <p className="text-sm text-slate-500">
          Medicines whose valid (non-expired) stock is at or below reorder level.
        </p>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Medicine</th>
                <th className="px-4 py-3.5">Supplier</th>
                <th className="px-4 py-3.5 text-right">Valid Stock</th>
                <th className="px-4 py-3.5 text-right">Reorder Level</th>
                <th className="px-5 py-3.5 text-right">Restock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((m) => (
                <tr key={m._id}>
                  <td className="px-5 py-3.5">
                    <div className="font-bold text-slate-900">
                      {m.brandName} {m.strength}
                    </div>
                    <div className="text-xs text-slate-500">{m.genericName}</div>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-slate-600">
                    {m.supplier || '—'}
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        m.validStock === 0
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {m.validStock}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-xs">
                    {m.reorderLevel}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setTarget(m);
                        setForm({ batchNumber: '', expiryDate: '', qty: '' });
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      <PackagePlus className="h-3.5 w-3.5" />
                      Add Stock
                    </button>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-xs text-emerald-700 font-semibold">
                    All medicines are adequately stocked!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(target)}
        title={`Restock — ${target?.brandName || ''}`}
        onClose={() => setTarget(null)}
      >
        <form onSubmit={handleRestock} className="space-y-3">
          <input
            required
            placeholder="New Batch Number *"
            value={form.batchNumber}
            onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            type="date"
            value={form.expiryDate}
            onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            type="number"
            min="1"
            placeholder="Quantity to Add *"
            value={form.qty}
            onChange={(e) => setForm({ ...form, qty: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTarget(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white"
            >
              {saving ? 'Restocking...' : 'Add Batch'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
