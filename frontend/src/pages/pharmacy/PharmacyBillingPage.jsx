import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  ShoppingCart,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
} from 'lucide-react';
import { api, errorMessage, newRequestKey, todayIST } from '../../lib/api';
import { ErrorBanner } from '../../components/Ui';
import { PharmacyReceiptModal } from '../../components/PharmacyReceiptModal';

const money = (v) => `₹${Number(v || 0).toFixed(2)}`;
const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

function calcLine({ qty, mrp, discountPct = 0, gstPct = 0 }) {
  const q = Math.max(0, Number(qty) || 0);
  const price = Math.max(0, Number(mrp) || 0);
  const disc = Math.min(100, Math.max(0, Number(discountPct) || 0));
  const gst = Math.max(0, Number(gstPct) || 0);
  const subtotal = round2(q * price);
  const discountAmount = round2((subtotal * disc) / 100);
  const lineTotal = round2(subtotal - discountAmount);
  const taxableValue = gst > 0 ? round2(lineTotal / (1 + gst / 100)) : lineTotal;
  const gstAmount = round2(lineTotal - taxableValue);
  return { subtotal, discountAmount, taxableValue, gstAmount, lineTotal };
}

export default function PharmacyBillingPage() {
  const [params] = useSearchParams();
  const rxIdParam = params.get('rx');

  const [medicines, setMedicines] = useState([]);
  const [search, setSearch] = useState('');
  const [patient, setPatient] = useState({
    patientName: '',
    patientId: '',
    age: '',
    gender: 'Male',
    doctorName: '',
    prescriptionDate: todayIST(),
  });
  const [linkedRx, setLinkedRx] = useState(null);
  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [txId, setTxId] = useState(() => newRequestKey());
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [completedBill, setCompletedBill] = useState(null);

  useEffect(() => {
    api
      .get('/pharmacy/medicines')
      .then(({ data }) => setMedicines(data))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  useEffect(() => {
    if (!rxIdParam || medicines.length === 0) return;
    api.get('/pharmacy/prescriptions').then(({ data }) => {
      const rx = data.find((r) => r._id === rxIdParam);
      if (!rx) return;
      setLinkedRx(rx);
      setPatient({
        patientName: rx.patientName || '',
        patientId: rx.patientId || '',
        age: rx.age ?? '',
        gender: rx.gender || 'Other',
        doctorName: rx.doctorName || '',
        prescriptionDate: rx.prescriptionDate || todayIST(),
      });
    });
  }, [rxIdParam, medicines.length]);

  const matches =
    search.trim().length >= 2
      ? medicines
          .filter((m) =>
            `${m.brandName} ${m.genericName} ${m.strength}`
              .toLowerCase()
              .includes(search.trim().toLowerCase())
          )
          .slice(0, 8)
      : [];

  const addMedicineToCart = (med) => {
    setError('');
    // FEFO: pick earliest valid non-expired batch with qty > 0
    const validBatches = (med.batches || [])
      .filter((b) => b.expiry?.bucket !== 'expired' && b.qty > 0)
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
    if (!validBatches.length) {
      setError(
        `No valid non-expired stock available for ${med.brandName} ${med.strength}. Expired stock cannot be sold.`
      );
      return;
    }
    const batch = validBatches[0];
    const existing = cart.find(
      (c) => c.medicineId === med._id && c.batchId === batch.batchId
    );
    if (existing) {
      if (existing.qty + 1 > batch.qty) {
        setError(`Only ${batch.qty} units available in batch ${batch.batchNumber}.`);
        return;
      }
      setCart(
        cart.map((c) =>
          c === existing ? { ...c, qty: c.qty + 1 } : c
        )
      );
    } else {
      setCart([
        ...cart,
        {
          medicineId: med._id,
          brandName: med.brandName,
          genericName: med.genericName,
          strength: med.strength,
          form: med.form,
          batchId: batch.batchId,
          batchNumber: batch.batchNumber,
          expiryDate: batch.expiryDate,
          availableQty: batch.qty,
          expiryBucket: batch.expiry.bucket,
          validBatches,
          qty: 1,
          mrp: med.mrp,
          discountPct: 0,
          gstPct: med.gstPct,
        },
      ]);
    }
    setSearch('');
  };

  const updateCartItem = (idx, patch) => {
    setCart((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const next = { ...item, ...patch };
        if (patch.batchId) {
          const b = item.validBatches.find((x) => x.batchId === patch.batchId);
          if (b) {
            next.batchNumber = b.batchNumber;
            next.expiryDate = b.expiryDate;
            next.availableQty = b.qty;
            next.expiryBucket = b.expiry.bucket;
            if (next.qty > b.qty) next.qty = b.qty;
          }
        }
        return next;
      })
    );
  };

  const enrichedCart = cart.map((it) => ({ ...it, ...calcLine(it) }));
  const totals = enrichedCart.reduce(
    (acc, it) => ({
      subtotal: round2(acc.subtotal + it.subtotal),
      totalDiscount: round2(acc.totalDiscount + it.discountAmount),
      totalTaxable: round2(acc.totalTaxable + it.taxableValue),
      totalGst: round2(acc.totalGst + it.gstAmount),
      grandTotal: round2(acc.grandTotal + it.lineTotal),
    }),
    { subtotal: 0, totalDiscount: 0, totalTaxable: 0, totalGst: 0, grandTotal: 0 }
  );

  const handleCheckout = async (e) => {
    e.preventDefault();
    setError('');
    if (linkedRx?.checkWithDoctor) {
      setError(
        'This prescription is flagged "Check with doctor". Clear the flag on the Prescriptions page before billing.'
      );
      return;
    }
    if (!cart.length) return setError('Add at least one medicine to the bill.');
    for (const line of cart) {
      if (line.qty <= 0 || line.qty > line.availableQty) {
        return setError(
          `Invalid quantity for ${line.brandName} (Batch ${line.batchNumber} has ${line.availableQty} available).`
        );
      }
    }
    setSaving(true);
    try {
      const { data } = await api.post('/pharmacy/bills', {
        transactionId: txId,
        patient,
        items: cart.map((c) => ({
          medicineId: c.medicineId,
          batchId: c.batchId,
          qty: Number(c.qty),
          discountPct: Number(c.discountPct || 0),
        })),
        paymentMethod,
        linkedPrescriptionId: linkedRx?._id,
      });
      setCompletedBill(data.bill);
      setCart([]);
      setLinkedRx(null);
      setTxId(newRequestKey());
      setPatient({
        patientName: '',
        patientId: '',
        age: '',
        gender: 'Male',
        doctorName: '',
        prescriptionDate: todayIST(),
      });
      const medRes = await api.get('/pharmacy/medicines');
      setMedicines(medRes.data);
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
            New Pharmacy Billing Counter
          </h1>
          <p className="text-sm text-slate-500">
            Automatic earliest-expiry batch (FEFO) · Expired stock blocked ·
            GST-inclusive MRP extraction
          </p>
        </div>
      </div>

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {linkedRx?.checkWithDoctor && (
        <div className="flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900">
          <ShieldAlert className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">
              Blocked: "Check with doctor" Flag Active
            </div>
            <p className="text-xs mt-0.5">{linkedRx.clarificationNote}</p>
          </div>
        </div>
      )}

      <form onSubmit={handleCheckout} className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8 space-y-5">
          {/* Patient Info */}
          <div className="glass-card rounded-3xl p-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Patient Name *
              </label>
              <input
                type="text"
                required
                value={patient.patientName}
                onChange={(e) =>
                  setPatient({ ...patient, patientName: e.target.value })
                }
                placeholder="Fictional name"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Patient ID (Optional)
              </label>
              <input
                type="text"
                value={patient.patientId}
                onChange={(e) =>
                  setPatient({ ...patient, patientId: e.target.value })
                }
                placeholder="SWP-000001"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Prescribing Doctor
              </label>
              <input
                type="text"
                value={patient.doctorName}
                onChange={(e) =>
                  setPatient({ ...patient, doctorName: e.target.value })
                }
                placeholder="Dr. Name"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Medicine Search (Autocomplete >= 2 chars) */}
          <div className="glass-card rounded-3xl p-5 relative">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              Search Medicine (Brand or Generic — min 2 characters)
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Type e.g. Para, Amoxi, Panto, Cetri..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 focus:outline-none"
              />
            </div>

            {search.trim().length >= 2 && (
              <div className="mt-2 rounded-2xl border border-slate-200 bg-white shadow-lg divide-y divide-slate-100 overflow-hidden">
                {matches.length === 0 ? (
                  <div className="p-4 text-xs text-slate-500 text-center">
                    No medicine matches "{search}".
                  </div>
                ) : (
                  matches.map((m) => (
                    <button
                      key={m._id}
                      type="button"
                      onClick={() => addMedicineToCart(m)}
                      className="flex w-full items-center justify-between px-4 py-3 text-left hover:bg-emerald-50/70 transition"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {m.brandName}{' '}
                          <span className="font-normal text-slate-500">
                            {m.strength} ({m.form})
                          </span>
                        </div>
                        <div className="text-xs text-slate-500">
                          {m.genericName} · GST {m.gstPct}%
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-sm text-slate-900">
                          {money(m.mrp)}
                        </div>
                        <div
                          className={`text-[11px] font-semibold ${
                            m.validStock > 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {m.validStock > 0
                            ? `${m.validStock} valid in stock`
                            : 'OUT OF VALID STOCK'}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Cart Table */}
          <div className="glass-card rounded-3xl overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-3.5 flex items-center gap-2 font-bold text-slate-900">
              <ShoppingCart className="h-4 w-4 text-emerald-600" />
              Bill Items ({cart.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 text-left text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Medicine</th>
                    <th className="px-3 py-2.5">Batch (FEFO)</th>
                    <th className="px-3 py-2.5 text-right">Qty</th>
                    <th className="px-3 py-2.5 text-right">MRP</th>
                    <th className="px-3 py-2.5 text-right">Disc%</th>
                    <th className="px-3 py-2.5 text-right">Total</th>
                    <th className="px-3 py-2.5" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cart.length === 0 && (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-slate-500">
                        Search and click a medicine above to add it to the bill.
                      </td>
                    </tr>
                  )}
                  {enrichedCart.map((item, idx) => (
                    <tr key={`${item.medicineId}-${item.batchId}`}>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">
                          {item.brandName} {item.strength}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.genericName} · GST {item.gstPct}% incl.
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <select
                          value={item.batchId}
                          onChange={(e) =>
                            updateCartItem(idx, { batchId: e.target.value })
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-mono"
                        >
                          {item.validBatches.map((b) => (
                            <option key={b.batchId} value={b.batchId}>
                              {b.batchNumber} (Exp {b.expiryDate} · {b.qty} avail)
                            </option>
                          ))}
                        </select>
                        {item.expiryBucket === '30' && (
                          <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-orange-700">
                            <AlertTriangle className="h-3 w-3" /> Expires ≤ 30d
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <input
                          type="number"
                          min={1}
                          max={item.availableQty}
                          value={item.qty}
                          onChange={(e) =>
                            updateCartItem(idx, {
                              qty: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                            })
                          }
                          className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-right font-semibold"
                        />
                        <div className="text-[10px] text-slate-400">
                          max {item.availableQty}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-medium">
                        {money(item.mrp)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={item.discountPct}
                          onChange={(e) =>
                            updateCartItem(idx, {
                              discountPct: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                            })
                          }
                          className="w-14 rounded-lg border border-slate-300 px-2 py-1 text-right"
                        />
                      </td>
                      <td className="px-3 py-3 text-right font-extrabold text-slate-900">
                        {money(item.lineTotal)}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setCart(cart.filter((_, i) => i !== idx))
                          }
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Payment Summary */}
        <div className="xl:col-span-4 space-y-4">
          <div className="glass-card rounded-3xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900">Bill Summary</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Subtotal (MRP)</span>
                <span className="font-medium">{money(totals.subtotal)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Discount</span>
                <span>- {money(totals.totalDiscount)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>Taxable Value</span>
                <span>{money(totals.totalTaxable)}</span>
              </div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>Included GST (extracted)</span>
                <span>{money(totals.totalGst)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-3 text-xl font-extrabold text-slate-900">
                <span>Payable</span>
                <span>{money(totals.grandTotal)}</span>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-600 mb-2">
                DEMO Payment Method
              </div>
              <div className="grid grid-cols-3 gap-2">
                {['Cash', 'UPI', 'Card'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={`rounded-xl border py-2 text-xs font-bold transition ${
                      paymentMethod === m
                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving || !cart.length || linkedRx?.checkWithDoctor}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 py-3 text-sm font-bold text-white shadow-lg shadow-emerald-600/30 hover:from-emerald-700 hover:to-teal-600 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {saving
                ? 'Saving Bill...'
                : `Confirm & Pay ${money(totals.grandTotal)}`}
            </button>

            <p className="text-[11px] text-slate-500 text-center">
              Stock deduction runs atomically & idempotently on MongoDB.
            </p>
          </div>
        </div>
      </form>

      <PharmacyReceiptModal
        bill={completedBill}
        onClose={() => setCompletedBill(null)}
      />
    </div>
  );
}
