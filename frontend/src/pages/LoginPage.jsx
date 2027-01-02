import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  HeartPulse,
  Lock,
  User,
  AlertCircle,
  ShieldCheck,
  Stethoscope,
  Pill,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/api';

const PORTALS = [
  {
    key: 'RECEPTION',
    title: 'Reception Desk',
    subtitle: 'OP, IP, 20 Beds, Labs & Billing',
    brand: 'Swetha Hospitals',
    hint: 'reception / swetha123',
    defaultUser: 'reception',
    icon: Stethoscope,
    activeRing: 'border-blue-500 bg-blue-50/90 ring-2 ring-blue-200',
    iconBg: 'from-blue-600 to-cyan-500',
    btn: 'from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 shadow-blue-600/30',
  },
  {
    key: 'PHARMACY',
    title: 'Pharmacy Counter',
    subtitle: 'Billing, FEFO Stock, Expiry & Rx',
    brand: 'Swetha Medicals',
    hint: 'pharmacy / pharmacy123',
    defaultUser: 'pharmacy',
    icon: Pill,
    activeRing: 'border-emerald-500 bg-emerald-50/90 ring-2 ring-emerald-200',
    iconBg: 'from-emerald-600 to-teal-500',
    btn: 'from-emerald-600 to-teal-500 hover:from-emerald-700 hover:to-teal-600 shadow-emerald-600/30',
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const expired = params.get('expired') === '1';

  const [portal, setPortal] = useState('RECEPTION');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const active = PORTALS.find((p) => p.key === portal);

  const selectPortal = (key) => {
    setPortal(key);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(username.trim(), password, portal);
      if (user.role === 'PHARMACY') {
        navigate('/pharmacy', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(errorMessage(err, 'Invalid username or password'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen navy-sidebar flex items-center justify-center p-4 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-28 -right-28 h-[420px] w-[420px] rounded-full bg-blue-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -left-28 h-[420px] w-[420px] rounded-full bg-emerald-400/20 blur-3xl" />

      <div className="w-full max-w-xl relative z-10">
        {/* Header */}
        <div className="mb-7 text-center">
          <div
            className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br ${active.iconBg} text-white shadow-xl ring-4 ring-white/10 transition-all duration-300`}
          >
            <HeartPulse className="h-9 w-9" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            Swetha Hospitals Suite
          </h1>
          <p className="mt-1.5 text-sm text-sky-200/85">
            Choose your department portal to sign in
          </p>
        </div>

        <div className="rounded-3xl bg-white/95 backdrop-blur-xl p-6 sm:p-8 shadow-2xl border border-white/60">
          {/* Portal Selector Cards */}
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PORTALS.map((p) => {
              const Icon = p.icon;
              const isSelected = portal === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => selectPortal(p.key)}
                  className={`relative text-left rounded-2xl border-2 p-4 transition-all ${
                    isSelected
                      ? p.activeRing
                      : 'border-slate-200 bg-slate-50/70 hover:bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  {isSelected && (
                    <CheckCircle2
                      className={`absolute top-3 right-3 h-4 w-4 ${
                        p.key === 'PHARMACY' ? 'text-emerald-600' : 'text-blue-600'
                      }`}
                    />
                  )}
                  <div
                    className={`mb-2.5 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${p.iconBg} text-white shadow-md`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="text-sm font-extrabold text-slate-900">
                    {p.title}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    {p.brand}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-600">
                    {p.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          {expired && !error && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              Your session expired. Please sign in again.
            </div>
          )}

          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                {active.title} Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={active.defaultUser}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-4 pl-10 text-sm focus:bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none transition"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r ${active.btn} py-3 text-sm font-bold text-white shadow-lg disabled:opacity-60 transition`}
            >
              <span>
                {submitting
                  ? `Entering ${active.title}...`
                  : `Sign In to ${active.title}`}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-100 px-3.5 py-2.5 text-[11px] text-slate-600">
            <span>
              Demo login for <strong>{active.title}</strong>:{' '}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono font-semibold text-slate-900 border border-slate-200">
                {active.hint}
              </code>
            </span>
          </div>

          <div className="mt-3 flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-[11px] text-amber-900">
            <ShieldCheck className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
            <div>
              <span className="font-bold">DEMO SYSTEM:</span> Fictional patient &
              inventory data only. Never enter real bank, card, or UPI credentials.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
