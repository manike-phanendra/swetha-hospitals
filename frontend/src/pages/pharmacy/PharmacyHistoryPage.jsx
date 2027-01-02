import { useEffect, useState } from 'react';
import { Search, Printer } from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { ErrorBanner } from '../../components/Ui';
import { PharmacyReceiptModal } from '../../components/PharmacyReceiptModal';

const money = (v) => `₹${Number(v || 0).toFixed(2)}`;

export default function PharmacyHistoryPage() {
  const [query, setQuery] = useState('');
  const [bills, setBills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [receiptBill, setReceiptBill] = useState(null);

  const load = async (q = query) => {
    setLoading(true);
    try {
      const { data } = await api.get('/pharmacy/bills', { params: { q } });
      setBills(data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => load(query), 200);
    return () => clearTimeout(t);
  }, [query]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">
          Pharmacy Billing History
        </h1>
        <p className="text-sm text-slate-500">
          Search completed invoices and reprint GST-inclusive receipts.
        </p>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search bill #, patient, ID, or doctor..."
          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm focus:border-emerald-600 focus:outline-none"
        />
      </div>

      <div className="glass-card rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Bill #</th>
                <th className="px-4 py-3.5">Date</th>
                <th className="px-4 py-3.5">Patient</th>
                <th className="px-4 py-3.5">Items</th>
                <th className="px-4 py-3.5">Method</th>
                <th className="px-4 py-3.5 text-right">Total</th>
                <th className="px-5 py-3.5 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-xs text-slate-500">
                    Loading bills...
                  </td>
                </tr>
              )}
              {!loading && bills.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-xs text-slate-500">
                    No bills found.
                  </td>
                </tr>
              )}
              {!loading &&
                bills.map((b) => (
                  <tr key={b._id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-emerald-700">
                      {b.billNumber}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {b.billDate}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">
                        {b.patientName}
                      </div>
                      <div className="text-xs text-slate-500">
                        {b.doctorName || b.patientId || ''}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {(b.items || []).length} line(s)
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                        {b.paymentMethod}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right font-extrabold text-slate-900">
                      {money(b.grandTotal)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setReceiptBill(b)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Print
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      <PharmacyReceiptModal
        bill={receiptBill}
        onClose={() => setReceiptBill(null)}
      />
    </div>
  );
}
