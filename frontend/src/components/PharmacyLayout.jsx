import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ShoppingCart,
  History,
  Package,
  AlertTriangle,
  TrendingDown,
  FileText,
  Pill,
  LogOut,
  ArrowLeftRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LiveClockPill } from './Layout';

const PHARMACY_NAV = [
  { to: '/pharmacy', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/pharmacy/billing', label: 'New Billing', icon: ShoppingCart },
  { to: '/pharmacy/history', label: 'Billing History', icon: History },
  { to: '/pharmacy/stock', label: 'Stock Details', icon: Package },
  { to: '/pharmacy/expiry', label: 'Expiry Alerts', icon: AlertTriangle },
  { to: '/pharmacy/low-stock', label: 'Low Stock', icon: TrendingDown },
  { to: '/pharmacy/prescriptions', label: 'Prescriptions', icon: FileText },
];

export default function PharmacyLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex">
      {/* Midnight Navy Sidebar with Emerald/Teal Pharmacy Accent */}
      <aside className="no-print navy-sidebar hidden lg:flex lg:w-64 lg:flex-col text-slate-100 shrink-0 rounded-r-3xl shadow-2xl shadow-slate-950/25 overflow-hidden relative z-20">
        <div className="px-6 pt-7 pb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400/25 to-teal-600/35 ring-2 ring-emerald-300/40 shadow-lg shadow-emerald-500/25">
            <Pill className="h-8 w-8 text-emerald-200" />
          </div>
          <div className="text-base font-extrabold tracking-tight text-white leading-tight">
            Swetha Medicals
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-emerald-300/90">
            Hospital Pharmacy Counter
          </div>
          <div className="mt-1 text-[10px] italic text-slate-400">
            Safe Dispensing · FEFO Active
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 pr-3">
          {PHARMACY_NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `group flex items-center gap-3.5 pl-6 pr-4 py-3 text-sm font-medium transition-all rounded-r-2xl ${
                  isActive
                    ? 'bg-gradient-to-r from-emerald-600 via-teal-500 to-cyan-500 text-white shadow-lg shadow-teal-600/35'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="px-6 pt-4 pb-6 mt-auto space-y-2">
          <div className="text-center text-xs font-semibold italic text-emerald-100/85 leading-snug mb-2">
            Trusted Care at
            <br />
            Every Prescription
          </div>
          {user?.role === 'ADMIN' && (
            <NavLink
              to="/"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/30 bg-sky-500/15 py-2 text-xs font-semibold text-sky-200 hover:bg-sky-500/25 transition"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Reception Desk
            </NavLink>
          )}
          <button
            type="button"
            onClick={onLogout}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 py-2 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            Switch Portal / Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Desktop Floating Top Pill (except when dashboard renders its own hero bar) */}
        <header className="no-print flex items-center justify-between px-4 py-3 lg:px-6 bg-[#06142e] lg:bg-transparent text-white lg:text-slate-900">
          <div className="flex items-center gap-2 lg:hidden">
            <Pill className="h-5 w-5 text-emerald-300" />
            <span className="font-bold text-sm">Swetha Medicals</span>
          </div>
          <div className="hidden lg:block text-xs font-semibold text-slate-500">
            Swetha Hospitals Suite · Pharmacy Portal (FEFO + GST-Inclusive)
          </div>
          <LiveClockPill user={user} onLogout={onLogout} />
        </header>

        {/* Mobile Nav */}
        <nav className="no-print flex lg:hidden overflow-x-auto gap-1.5 bg-white/85 backdrop-blur-md px-3 py-2 border-b border-slate-200/70">
          {PHARMACY_NAV.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <main className="flex-1 p-4 sm:p-6 lg:px-6 lg:pb-6 lg:pt-2 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
