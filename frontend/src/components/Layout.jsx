import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Home,
  Users,
  Stethoscope,
  Building2,
  BedDouble,
  FlaskConical,
  LogOut,
  HeartPulse,
  Calendar,
  Clock,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV = [
  { to: '/', label: 'Reception', icon: Home, end: true },
  { to: '/op/new', label: 'New OP Visit', icon: Stethoscope },
  { to: '/patients', label: 'Patients', icon: Users },
  { to: '/ip/new', label: 'Admit IP', icon: Building2 },
  { to: '/beds', label: 'Bed Board (20)', icon: BedDouble },
  { to: '/lab/new', label: 'Lab Orders', icon: FlaskConical },
];

export function LiveClockPill({ user, onLogout }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  const dateStr = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(now);

  const timeStr = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(now);

  const initial = (user?.username || 'R')[0].toUpperCase();

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <span className="inline-flex items-center rounded-full bg-amber-400/95 px-2.5 py-1 text-[10px] font-black tracking-widest text-slate-950 shadow-sm">
        DEMO
      </span>
      <div className="hidden sm:inline-flex items-center gap-3 rounded-full bg-slate-950/80 px-4 py-2 text-xs font-medium text-white shadow-md backdrop-blur-md border border-white/15">
        <span className="inline-flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 text-sky-300" />
          {dateStr}
        </span>
        <span className="h-3.5 w-px bg-white/20" />
        <span className="inline-flex items-center gap-1.5 font-mono">
          <Clock className="h-3.5 w-3.5 text-sky-300" />
          {timeStr}
        </span>
      </div>
      <button
        type="button"
        onClick={onLogout}
        title="Sign out"
        className="inline-flex items-center gap-2 rounded-full bg-slate-950/80 pl-1.5 pr-3 py-1.5 text-xs font-semibold text-white shadow-md backdrop-blur-md border border-white/15 hover:bg-slate-900 transition"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-xs font-extrabold text-slate-900">
          {initial}
        </span>
        <span className="capitalize">{user?.username}</span>
        <ChevronDown className="h-3.5 w-3.5 text-slate-300" />
      </button>
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const onLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex">
      {/* Deep Midnight-Navy Sidebar */}
      <aside className="no-print navy-sidebar hidden lg:flex lg:w-64 lg:flex-col text-slate-100 shrink-0 rounded-r-3xl shadow-2xl shadow-slate-950/25 overflow-hidden relative z-20">
        {/* Brand Header */}
        <div className="px-6 pt-7 pb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400/20 to-blue-600/30 ring-2 ring-sky-300/40 shadow-lg shadow-sky-500/20">
            <HeartPulse className="h-8 w-8 text-sky-200" />
          </div>
          <div className="text-base font-extrabold tracking-tight text-white leading-tight">
            Swetha Hospitals
          </div>
          <div className="mt-0.5 text-[11px] font-medium text-sky-200/80">
            Multi-Speciality Reception
          </div>
          <div className="mt-1 text-[10px] italic text-slate-400">
            Care Today... Health Forever...
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1.5 pr-3">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `group flex items-center gap-3.5 pl-6 pr-4 py-3 text-sm font-medium transition-all rounded-r-2xl ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-600 via-blue-500 to-cyan-500 text-white shadow-lg shadow-blue-600/35'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`
              }
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Bottom ECG Heartbeat Decorative Wave */}
        <div className="px-6 pt-4 pb-6 mt-auto">
          <div className="text-center text-sm font-semibold italic text-sky-100/90 leading-snug mb-3">
            Your Health
            <br />
            Our Priority
          </div>
          <svg
            viewBox="0 0 220 44"
            className="w-full h-10 opacity-85"
            fill="none"
          >
            <defs>
              <linearGradient id="ecgGrad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.1" />
                <stop offset="45%" stopColor="#38bdf8" stopOpacity="0.95" />
                <stop offset="85%" stopColor="#93c5fd" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.2" />
              </linearGradient>
            </defs>
            <path
              d="M0 28 H58 L68 18 L78 36 L90 6 L102 39 L112 22 L122 28 H155 C160 18 173 18 175 28 C177 18 190 18 195 28 L175 41 L155 28"
              stroke="url(#ecgGrad)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <button
            type="button"
            onClick={onLogout}
            className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 py-2 text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Header */}
        <header className="no-print flex lg:hidden items-center justify-between bg-[#06142e] text-white px-4 py-3 shadow-md">
          <div className="flex items-center gap-2">
            <HeartPulse className="h-5 w-5 text-sky-300" />
            <span className="font-bold text-sm">Swetha Hospitals</span>
          </div>
          <LiveClockPill user={user} onLogout={onLogout} />
        </header>

        {/* Mobile Nav Strip */}
        <nav className="no-print flex lg:hidden overflow-x-auto gap-1.5 bg-white/80 backdrop-blur-md px-3 py-2 border-b border-slate-200/70">
          {NAV.map(({ to, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <main className="flex-1 p-4 sm:p-6 lg:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
