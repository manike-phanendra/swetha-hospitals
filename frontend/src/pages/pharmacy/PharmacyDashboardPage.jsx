import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Pill,
  Package,
  TrendingDown,
  AlertTriangle,
  Clock,
  IndianRupee,
  Receipt,
  ShoppingCart,
  FileText,
  RefreshCw,
  Zap,
  ArrowRight,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import { api, errorMessage } from '../../lib/api';
import { ErrorBanner } from '../../components/Ui';
import { PharmacyReceiptModal } from '../../components/PharmacyReceiptModal';

const money = (v) => `₹${Number(v || 0).toFixed(2)}`;

function PhKpiCard({ icon: Icon, label, value, sub, tone = 'emerald' }) {
  const tones = {
    emerald: 'from-white via-emerald-50/85 to-teal-100/75 border-emerald-100/90',
    blue: 'from-white via-blue-50/85 to-sky-100/80 border-blue-100/90',
    amber: 'from-white via-amber-50/85 to-orange-100/75 border-amber-100/90',
    rose: 'from-white via-rose-50/85 to-pink-100/75 border-rose-100/90',
    purple: 'from-white via-violet-50/85 to-indigo-100/80 border-violet-100/90',
  };
  const badges = {
    emerald: 'from-emerald-500 to-teal-500 shadow-emerald-500/30',
    blue: 'from-blue-600 to-sky-500 shadow-blue-500/30',
    amber: 'from-amber-500 to-orange-500 shadow-orange-500/30',
    rose: 'from-rose-600 to-pink-500 shadow-rose-500/30',
    purple: 'from-violet-600 to-indigo-500 shadow-violet-500/30',
  };
  return (
    <div
      className={`rounded-2xl bg-gradient-to-br ${tones[tone]} border p-4 shadow-md shadow-slate-900/5`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${badges[tone]} text-white shadow-lg`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-slate-600 truncate">
            {label}
          </div>
          <div className="mt-0.5 text-2xl font-extrabold text-slate-900">
            {value}
          </div>
          {sub && (
            <div className="text-[11px] font-medium text-slate-500 truncate">
              {sub}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PharmacyDashboardPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [receiptBill, setReceiptBill] = useState(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/pharmacy/summary');
      setSummary(data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const c = summary?.cards;

  return (
    <div className="space-y-5">
      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {/* Hero Header Banner */}
      <section className="navy-sidebar relative overflow-hidden rounded-3xl p-6 text-white shadow-xl shadow-slate-900/20">
        <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-5">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 px-3 py-1 text-[11px] font-bold text-emerald-200 mb-3">
              <Pill className="h-3.5 w-3.5" />
              Swetha Medicals · FEFO & GST-Inclusive Billing
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight">
              Pharmacy Counter Dashboard
            </h1>
            <p className="mt-1 text-sm text-sky-100/80">
              Real-time MongoDB inventory, earliest-expiry batch deduction &
              paper-prescription safety checks.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={load}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/15"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <Link
              to="/pharmacy/billing"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-emerald-600/30 hover:from-emerald-600 hover:to-teal-600"
            >
              <ShoppingCart className="h-4 w-4" />
              New Billing
            </Link>
          </div>
        </div>
      </section>

      {/* 7 KPI Cards from darshitha02/pharmacy */}
      {c && (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <PhKpiCard
            icon={Pill}
            label="Total Medicines"
            value={c.totalMedicines}
            sub="Active SKUs in inventory"
            tone="blue"
          />
          <PhKpiCard
            icon={Package}
            label="Available Valid Stock"
            value={c.totalAvailableStock}
            sub="Non-expired units ready to sell"
            tone="emerald"
          />
          <PhKpiCard
            icon={TrendingDown}
            label="Low Stock Alerts"
            value={c.lowStockCount}
            sub="At or below reorder level"
            tone="amber"
          />
          <PhKpiCard
            icon={AlertTriangle}
            label="Expired Batches"
            value={c.expiredBatches}
            sub="Strictly blocked from billing"
            tone="rose"
          />
          <PhKpiCard
            icon={Clock}
            label="Expiring Within 90 Days"
            value={c.expiringSoon90}
            sub="Prioritised automatically (FEFO)"
            tone="amber"
          />
          <PhKpiCard
            icon={IndianRupee}
            label="Today's Sales"
            value={money(c.todaySales)}
            sub="GST-inclusive DEMO revenue"
            tone="purple"
          />
          <PhKpiCard
            icon={Receipt}
            label="Today's Bills"
            value={c.todayBills}
            sub="Completed pharmacy invoices"
            tone="blue"
          />
          <PhKpiCard
            icon={FileText}
            label="Pending Prescriptions"
            value={c.pendingRx}
            sub={
              c.doctorCheckRx > 0
                ? `${c.doctorCheckRx} flagged "Check with doctor"`
                : 'Ready to dispense'
            }
            tone={c.doctorCheckRx > 0 ? 'rose' : 'emerald'}
          />
        </div>
      )}

      {/* Quick Actions + Alerts + Recent Bills */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Recent Bills */}
        <section className="xl:col-span-5 glass-card rounded-3xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Recent Transactions
            </h2>
            <Link
              to="/pharmacy/history"
              className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1"
            >
              History <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="space-y-2">
            {(summary?.recentBills || []).length === 0 && (
              <p className="py-6 text-center text-xs text-slate-500">
                No pharmacy bills yet.
              </p>
            )}
            {(summary?.recentBills || []).map((b) => (
              <div
                key={b._id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 px-3.5 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-900 truncate">
                    {b.patientName}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500">
                    {b.billNumber} · {b.paymentMethod}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-extrabold text-emerald-700">
                    {money(b.grandTotal)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setReceiptBill(b)}
                    className="rounded-lg bg-white border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                    title="View & Reprint Receipt"
                  >
                    <Printer className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Expiry Alerts */}
        <section className="xl:col-span-4 glass-card rounded-3xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Expiry Alerts</h2>
            <Link
              to="/pharmacy/expiry"
              className="text-xs font-semibold text-rose-600 hover:underline inline-flex items-center gap-1"
            >
              Manage <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="space-y-2">
            {(summary?.expiryAlerts || []).map((e, i) => (
              <div
                key={i}
                className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-xs ${
                  e.expiry.bucket === 'expired'
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : e.expiry.bucket === '30'
                      ? 'bg-orange-50 border-orange-200 text-orange-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-bold truncate">
                    {e.brandName} {e.strength}
                  </div>
                  <div className="font-mono text-[10px] opacity-80">
                    Batch {e.batchNumber} · {e.qty} units
                  </div>
                </div>
                <span className="shrink-0 font-bold">
                  {e.expiry.bucket === 'expired'
                    ? 'EXPIRED'
                    : `${e.expiry.days}d left`}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Low Stock + Safety Card */}
        <section className="xl:col-span-3 space-y-4">
          <div className="glass-card rounded-3xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">Low Stock</h2>
              <Link
                to="/pharmacy/low-stock"
                className="text-xs font-semibold text-amber-700 hover:underline"
              >
                Restock →
              </Link>
            </div>
            <div className="space-y-2">
              {(summary?.lowStockAlerts || []).slice(0, 4).map((m) => (
                <div
                  key={m._id}
                  className="flex items-center justify-between text-xs rounded-xl bg-amber-50/80 border border-amber-200/80 px-3 py-2"
                >
                  <span className="font-semibold text-slate-900 truncate">
                    {m.brandName}
                  </span>
                  <span className="font-mono font-bold text-amber-800 shrink-0">
                    {m.validStock}/{m.reorderLevel}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <Link
            to="/pharmacy/prescriptions"
            className="block rounded-3xl dark-glass-panel p-4 text-white hover:opacity-95 transition"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <ShieldAlert className="h-4 w-4" />
              Doctor Check Safety Rule
            </div>
            <p className="mt-1 text-[11px] text-sky-100/80">
              Prescriptions flagged "Check with doctor" are blocked from billing
              until cleared.
            </p>
            <div className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-emerald-300">
              <Zap className="h-3.5 w-3.5" /> Open Prescriptions →
            </div>
          </Link>
        </section>
      </div>

      <PharmacyReceiptModal
        bill={receiptBill}
        onClose={() => setReceiptBill(null)}
      />
    </div>
  );
}
