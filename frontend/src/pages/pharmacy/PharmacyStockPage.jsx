import { useEffect, useState } from 'react';
import { Search, Plus, PackagePlus } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { ErrorBanner, Modal } from '../../components/Ui';

const FORMS = [
  'All',
  'Tablet',
  'Capsule',
  'Syrup',
  'Injection',
  'Inhaler',
  'Drops',
  'Ointment',
];

const money = (v) => `₹${Number(v || 0).toFixed(2)}`;

export default function PharmacyStockPage() {
  const [query, setQuery] = useState('');
  const [formFilter, setFormFilter] = useState('All');
  const [medicines, setMedicines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [addMedOpen, setAddMedOpen] = useState(false);
  const [batchTarget, setBatchTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const [newMed, setNewMed] = useState({
    brandName: '',
    genericName: '',
    strength: '',
    form: 'Tablet',
    purchasePrice: '',
    mrp: '',
    gstPct: '12',
    supplier: '',
    reorderLevel: '25',
    batchNumber: '',
    expiryDate: '',
    qty: '',
  });
  const [newBatch, setNewBatch] = useState({
    batchNumber: '',
    expiryDate: '',
    qty: '',
  });

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/pharmacy/medicines', {
        params: { q: query, form: formFilter },
      });
      setMedicines(data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [query, formFilter]);

  const handleAddMed = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/pharmacy/medicines', newMed);
      setAddMedOpen(false);
      setNewMed({
        brandName: '',
        genericName: '',
        strength: '',
        form: 'Tablet',
        purchasePrice: '',
        mrp: '',
        gstPct: '12',
        supplier: '',
        reorderLevel: '25',
        batchNumber: '',
        expiryDate: '',
        qty: '',
      });
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAddBatch = async (e) => {
    e.preventDefault();
    if (!batchTarget) return;
    setSaving(true);
    setError('');
    try {
      await api.post(`/pharmacy/medicines/${batchTarget._id}/batches`, newBatch);
      setBatchTarget(null);
      setNewBatch({ batchNumber: '', expiryDate: '', qty: '' });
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
            Stock Details & Medicines
          </h1>
          <p className="text-sm text-slate-500">
            Multi-batch inventory tracking with FEFO expiry labels.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAddMedOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 px-4 py-2.5 text-sm font-bold text-white shadow-md hover:from-emerald-700 hover:to-teal-600"
        >
          <Plus className="h-4 w-4" />
          Add Medicine
        </button>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search brand, generic, or supplier..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>
        <select
          value={formFilter}
          onChange={(e) => setFormFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
        >
          {FORMS.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </div>

      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Medicine</th>
                <th className="px-3 py-3.5">Form</th>
                <th className="px-3 py-3.5 text-right">MRP / GST</th>
                <th className="px-3 py-3.5 text-right">Valid Stock</th>
                <th className="px-4 py-3.5">Batches</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-xs text-slate-500">
                    Loading stock...
                  </td>
                </tr>
              )}
              {!loading &&
                medicines.map((m) => (
                  <tr key={m._id} className="hover:bg-slate-50/70 align-top">
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-900">
                        {m.brandName} {m.strength}
                      </div>
                      <div className="text-xs text-slate-500">
                        {m.genericName} · {m.supplier || '—'}
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-xs text-slate-600">{m.form}</td>
                    <td className="px-3 py-3.5 text-right text-xs">
                      <div className="font-bold text-slate-900">{money(m.mrp)}</div>
                      <div className="text-slate-500">GST {m.gstPct}%</div>
                    </td>
                    <td className="px-3 py-3.5 text-right">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          m.validStock === 0
                            ? 'bg-rose-100 text-rose-700'
                            : m.isLowStock
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {m.validStock}
                      </span>
                      <div className="text-[10px] text-slate-400 mt-0.5">
                        Reorder: {m.reorderLevel}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        {m.batches.map((b) => (
                          <span
                            key={b.batchId}
                            className={`rounded-lg border px-2 py-0.5 text-[10px] font-mono ${
                              b.expiry.bucket === 'expired'
                                ? 'bg-rose-50 border-rose-200 text-rose-700 line-through'
                                : b.expiry.bucket === '30'
                                  ? 'bg-orange-50 border-orange-200 text-orange-800'
                                  : b.expiry.bucket === '60' || b.expiry.bucket === '90'
                                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                                    : 'bg-slate-50 border-slate-200 text-slate-700'
                            }`}
                          >
                            {b.batchNumber}: {b.qty} (Exp {b.expiryDate})
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setBatchTarget(m);
                          setNewBatch({ batchNumber: '', expiryDate: '', qty: '' });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <PackagePlus className="h-3.5 w-3.5" />
                        Add Batch
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Medicine Modal */}
      <Modal
        open={addMedOpen}
        title="Add New Medicine"
        onClose={() => setAddMedOpen(false)}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleAddMed} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            required
            placeholder="Brand Name *"
            value={newMed.brandName}
            onChange={(e) => setNewMed({ ...newMed, brandName: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Generic Name *"
            value={newMed.genericName}
            onChange={(e) => setNewMed({ ...newMed, genericName: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="Strength (e.g. 500 mg)"
            value={newMed.strength}
            onChange={(e) => setNewMed({ ...newMed, strength: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={newMed.form}
            onChange={(e) => setNewMed({ ...newMed, form: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          >
            {FORMS.filter((f) => f !== 'All').map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
          <input
            type="number"
            step="0.01"
            min="0"
            placeholder="Purchase Price (₹)"
            value={newMed.purchasePrice}
            onChange={(e) => setNewMed({ ...newMed, purchasePrice: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            type="number"
            step="0.01"
            min="0.01"
            placeholder="MRP incl. GST (₹) *"
            value={newMed.mrp}
            onChange={(e) => setNewMed({ ...newMed, mrp: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min="0"
            placeholder="GST %"
            value={newMed.gstPct}
            onChange={(e) => setNewMed({ ...newMed, gstPct: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min="0"
            placeholder="Reorder Level"
            value={newMed.reorderLevel}
            onChange={(e) => setNewMed({ ...newMed, reorderLevel: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            placeholder="Supplier"
            value={newMed.supplier}
            onChange={(e) => setNewMed({ ...newMed, supplier: e.target.value })}
            className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="sm:col-span-2 border-t border-slate-100 pt-2 text-xs font-bold text-slate-500">
            Initial Batch (Optional)
          </div>
          <input
            placeholder="Batch Number"
            value={newMed.batchNumber}
            onChange={(e) => setNewMed({ ...newMed, batchNumber: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={newMed.expiryDate}
            onChange={(e) => setNewMed({ ...newMed, expiryDate: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="number"
            min="1"
            placeholder="Initial Qty"
            value={newMed.qty}
            onChange={(e) => setNewMed({ ...newMed, qty: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex justify-end items-end gap-2">
            <button
              type="button"
              onClick={() => setAddMedOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white"
            >
              {saving ? 'Saving...' : 'Save Medicine'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Batch Modal */}
      <Modal
        open={Boolean(batchTarget)}
        title={`Add Batch — ${batchTarget?.brandName || ''}`}
        onClose={() => setBatchTarget(null)}
      >
        <form onSubmit={handleAddBatch} className="space-y-3">
          <input
            required
            placeholder="Batch Number *"
            value={newBatch.batchNumber}
            onChange={(e) =>
              setNewBatch({ ...newBatch, batchNumber: e.target.value })
            }
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            type="date"
            value={newBatch.expiryDate}
            onChange={(e) =>
              setNewBatch({ ...newBatch, expiryDate: e.target.value })
            }
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            type="number"
            min="1"
            placeholder="Quantity *"
            value={newBatch.qty}
            onChange={(e) => setNewBatch({ ...newBatch, qty: e.target.value })}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setBatchTarget(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white"
            >
              {saving ? 'Adding...' : 'Add Batch'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
