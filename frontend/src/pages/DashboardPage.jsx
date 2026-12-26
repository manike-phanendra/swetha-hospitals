import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  CheckCircle2,
  Clock,
  IndianRupee,
  Zap,
  Plus,
  Search,
  Building2,
  FlaskConical,
  BedDouble,
  Bell,
  ShieldCheck,
  Hourglass,
  Megaphone,
  ArrowRight,
  Stethoscope,
  Receipt,
  XCircle,
  Trophy,
  RefreshCw,
} from 'lucide-react';
import {
  api,
  errorMessage,
  formatRupees,
  formatDateTimeIST,
} from '../lib/api';
import { ErrorBanner, Modal } from '../components/Ui';
import { LiveClockPill } from '../components/Layout';
import { useAuth } from '../context/AuthContext';

function formatTimeShortIST(value) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(value));
}

// Smooth cubic Bezier path helper for sparkline & overview chart
function smoothPath(points) {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

function HeroKpiCard({ icon: Icon, label, value, sub, theme, sparkValues = [] }) {
  const styles = {
    blue: {
      bg: 'from-white via-blue-50/85 to-sky-100/90 border-blue-100/90',
      badge: 'from-blue-600 to-sky-500 shadow-blue-500/35',
      stroke: '#2563eb',
      fill: 'rgba(37, 99, 235, 0.16)',
      subText: 'text-blue-700',
    },
    green: {
      bg: 'from-white via-emerald-50/85 to-teal-100/80 border-emerald-100/90',
      badge: 'from-emerald-500 to-teal-500 shadow-emerald-500/35',
      stroke: '#059669',
      fill: 'rgba(16, 185, 129, 0.16)',
      subText: 'text-emerald-700',
    },
    amber: {
      bg: 'from-white via-amber-50/85 to-orange-100/75 border-amber-100/90',
      badge: 'from-amber-500 to-orange-500 shadow-orange-500/35',
      stroke: '#f59e0b',
      fill: 'rgba(245, 158, 11, 0.16)',
      subText: 'text-amber-700',
    },
    purple: {
      bg: 'from-white via-violet-50/85 to-indigo-100/85 border-violet-100/90',
      badge: 'from-violet-600 to-indigo-500 shadow-violet-500/35',
      stroke: '#7c3aed',
      fill: 'rgba(124, 58, 237, 0.16)',
      subText: 'text-violet-700',
    },
  };
  const s = styles[theme];
  const vals = sparkValues.length >= 2 ? sparkValues : [1, 2, 1.5, 3, 2.6, 3.8, 4.2];
  const max = Math.max(...vals, 1);
  const min = Math.min(...vals, 0);
  const pts = vals.map((v, i) => ({
    x: (i / (vals.length - 1)) * 100,
    y: 34 - ((v - min) / (max - min || 1)) * 26,
  }));
  const line = smoothPath(pts);
  const area = `${line} L 100 40 L 0 40 Z`;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br ${s.bg} border p-4 shadow-md shadow-slate-900/5 backdrop-blur-md flex flex-col justify-between min-h-[112px]`}
    >
      <div className="flex items-start gap-3 relative z-10">
        <div
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${s.badge} text-white shadow-lg`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-slate-600 truncate">
            {label}
          </div>
          <div className="mt-0.5 text-2xl font-extrabold tracking-tight text-slate-900 leading-tight">
            {value}
          </div>
          <div className={`mt-0.5 text-[11px] font-semibold ${s.subText} truncate`}>
            {sub}
          </div>
        </div>
      </div>

      {/* Bottom sparkline */}
      <svg
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        className="pointer-events-none absolute right-0 bottom-0 h-11 w-32 opacity-90"
      >
        <path d={area} fill={s.fill} />
        <path
          d={line}
          fill="none"
          stroke={s.stroke}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}

function WeeklyOpChart({ weeklyOp = [], todayCount = 0 }) {
  const data =
    weeklyOp.length === 7
      ? weeklyOp
      : [
          { label: 'Mon', thisWeek: 0, lastWeek: 0 },
          { label: 'Tue', thisWeek: 0, lastWeek: 0 },
          { label: 'Wed', thisWeek: 0, lastWeek: 0 },
          { label: 'Thu', thisWeek: 0, lastWeek: 0 },
          { label: 'Fri', thisWeek: 0, lastWeek: 0 },
          { label: 'Sat', thisWeek: 0, lastWeek: 0 },
          { label: 'Sun', thisWeek: 0, lastWeek: 0 },
        ];

  const maxRaw = Math.max(
    4,
    ...data.map((d) => Math.max(d.thisWeek, d.lastWeek))
  );
  const yMax = Math.ceil(maxRaw / 4) * 4;
  const W = 560;
  const H = 190;
  const padL = 36;
  const padR = 16;
  const padT = 32;
  const padB = 28;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const toPoints = (key) =>
    data.map((d, i) => ({
      x: padL + (i / (data.length - 1)) * innerW,
      y: padT + innerH - (d[key] / yMax) * innerH,
      val: d[key],
      label: d.label,
    }));

  const curPts = toPoints('thisWeek');
  const prevPts = toPoints('lastWeek');
  const curLine = smoothPath(curPts);
  const prevLine = smoothPath(prevPts);
  const curArea = `${curLine} L ${curPts[curPts.length - 1].x} ${padT + innerH} L ${curPts[0].x} ${padT + innerH} Z`;
  const prevArea = `${prevLine} L ${prevPts[prevPts.length - 1].x} ${padT + innerH} L ${prevPts[0].x} ${padT + innerH} Z`;

  // Highlight the peak day (or today)
  let peakIdx = data.length - 1;
  let peakVal = -1;
  data.forEach((d, i) => {
    if (d.thisWeek >= peakVal) {
      peakVal = d.thisWeek;
      peakIdx = i;
    }
  });
  const peakPt = curPts[peakIdx];

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(yMax * t));

  return (
    <div className="glass-card rounded-3xl p-5 flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Stethoscope className="h-4 w-4" />
          </div>
          <h2 className="text-base font-bold text-slate-900">
            Today's OP Overview
          </h2>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
            Last 7 Days
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-500 font-medium">
            <span className="h-2.5 w-2.5 rounded-full bg-indigo-300" />
            Prior 7 Days
          </span>
          <Link
            to="/patients"
            className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 transition"
          >
            View Details <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      <div className="w-full overflow-hidden">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[190px]">
          <defs>
            <linearGradient id="curOpArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563eb" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#2563eb" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="prevOpArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#818cf8" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#818cf8" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines */}
          {yTicks.map((tv) => {
            const y = padT + innerH - (tv / yMax) * innerH;
            return (
              <g key={tv}>
                <line
                  x1={padL}
                  y1={y}
                  x2={W - padR}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeWidth="1"
                  strokeDasharray={tv === 0 ? '0' : '4 4'}
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-medium"
                >
                  {tv}
                </text>
              </g>
            );
          })}

          {/* Prior 7 days curve */}
          <path d={prevArea} fill="url(#prevOpArea)" />
          <path
            d={prevLine}
            fill="none"
            stroke="#a5b4fc"
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* Last 7 days curve */}
          <path d={curArea} fill="url(#curOpArea)" />
          <path
            d={curLine}
            fill="none"
            stroke="#2563eb"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {/* Vertical highlight guide */}
          <line
            x1={peakPt.x}
            y1={peakPt.y}
            x2={peakPt.x}
            y2={padT + innerH}
            stroke="#93c5fd"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />

          {/* Data dots */}
          {prevPts.map((p, i) => (
            <circle key={`p-${i}`} cx={p.x} cy={p.y} r="3" fill="#c7d2fe" stroke="#818cf8" strokeWidth="1.5" />
          ))}
          {curPts.map((p, i) => (
            <circle
              key={`c-${i}`}
              cx={p.x}
              cy={p.y}
              r={i === peakIdx ? 5.5 : 3.5}
              fill={i === peakIdx ? '#2563eb' : '#ffffff'}
              stroke="#2563eb"
              strokeWidth="2.5"
            />
          ))}

          {/* Floating Navy Tooltip */}
          <g transform={`translate(${Math.min(Math.max(peakPt.x - 36, padL), W - padR - 72)}, ${Math.max(4, peakPt.y - 30)})`}>
            <rect width="72" height="22" rx="11" fill="#0f2347" />
            <text
              x="36"
              y="14.5"
              textAnchor="middle"
              className="fill-white text-[10px] font-bold"
            >
              {peakPt.val} {peakPt.val === 1 ? 'OP' : 'OPs'}
            </text>
          </g>

          {/* X Labels */}
          {curPts.map((p, i) => (
            <text
              key={`x-${i}`}
              x={p.x}
              y={H - 8}
              textAnchor="middle"
              className={`text-[11px] font-semibold ${
                i === data.length - 1 ? 'fill-blue-700' : 'fill-slate-600'
              }`}
            >
              {i === data.length - 1 ? `${p.label} (Today)` : p.label}
            </text>
          ))}
        </svg>
      </div>
      <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 px-1">
        <span>Live MongoDB OP history (IST)</span>
        <span className="font-semibold text-slate-700">
          Today: {todayCount} OP {todayCount === 1 ? 'visit' : 'visits'}
        </span>
      </div>
    </div>
  );
}

const ACTION_META = {
  CREATE: { label: 'Record Created', color: 'bg-emerald-500', icon: CheckCircle2 },
  PAYMENT: { label: 'Payment Received', color: 'bg-blue-600', icon: IndianRupee },
  REFUND: { label: 'Refund Issued', color: 'bg-rose-500', icon: Receipt },
  ADMIT: { label: 'IP Admitted', color: 'bg-indigo-600', icon: Building2 },
  DISCHARGE: { label: 'IP Discharged', color: 'bg-violet-600', icon: CheckCircle2 },
  TRANSFER: { label: 'Bed Transferred', color: 'bg-amber-500', icon: BedDouble },
  ADD_MED: { label: 'Medication Added', color: 'bg-purple-600', icon: Plus },
  VOID_MED: { label: 'Medication Voided', color: 'bg-rose-500', icon: XCircle },
  CANCEL: { label: 'Cancelled', color: 'bg-rose-500', icon: XCircle },
  BED_STATUS: { label: 'Bed Status Updated', color: 'bg-teal-600', icon: BedDouble },
  COMPLETE: { label: 'Consultation Done', color: 'bg-emerald-600', icon: CheckCircle2 },
};

export default function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/reception/summary');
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

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const markComplete = async (visit) => {
    setSaving(true);
    setError('');
    try {
      await api.post(`/op-visits/${visit._id}/complete`);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const confirmCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post(`/op-visits/${cancelTarget._id}/cancel`, {
        reason: cancelReason,
      });
      setCancelTarget(null);
      setCancelReason('');
      await load();
      if (data.needsRefund) {
        setError(
          `Visit cancelled. A payment of ${formatRupees(
            data.paidPaise
          )} exists — please open the bill to record a REFUND with a reason.`
        );
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const c = summary?.cards;
  const sparkOp = summary?.weeklyOp?.map((d) => d.thisWeek) || [];
  const nextOp = summary?.nextWaiting || null;

  const quickActions = [
    {
      label: 'Add OP',
      to: '/op/new',
      icon: Plus,
      tile: 'from-blue-500/80 to-cyan-500/60 border-sky-300/30',
    },
    {
      label: 'Bed Board',
      to: '/beds',
      icon: BedDouble,
      tile: 'from-indigo-500/80 to-purple-500/60 border-indigo-300/30',
    },
    {
      label: 'Search Patient',
      to: '/patients',
      icon: Search,
      tile: 'from-emerald-500/80 to-teal-500/60 border-emerald-300/30',
    },
    {
      label: 'Admit IP',
      to: '/ip/new',
      icon: Building2,
      tile: 'from-amber-500/80 to-orange-500/60 border-amber-300/30',
    },
    {
      label: 'Order Lab',
      to: '/lab/new',
      icon: FlaskConical,
      tile: 'from-cyan-500/80 to-teal-500/60 border-cyan-300/30',
    },
    {
      label: 'Refresh',
      action: load,
      icon: RefreshCw,
      tile: 'from-violet-500/80 to-indigo-500/60 border-violet-300/30',
    },
  ];

  return (
    <div className="space-y-5">
      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {/* HERO BANNER WITH HOSPITAL LOBBY BACKGROUND + KPI CARDS + QUICK ACTIONS */}
      <section className="relative overflow-hidden rounded-3xl shadow-lg shadow-slate-900/10 border border-white/80">
        {/* Background Lobby Image */}
        <img
          src="/hospital-hero.jpg"
          alt="Modern hospital reception lobby"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        {/* Soft translucent overlay for crystal-clear readability */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(105deg, rgba(226,236,252,0.92) 0%, rgba(235,242,253,0.72) 48%, rgba(222,233,252,0.48) 100%)',
          }}
        />

        <div className="relative z-10 p-5 sm:p-6">
          {/* Top-right floating date/time/profile pill */}
          <div className="hidden lg:flex justify-end mb-2">
            <LiveClockPill user={user} onLogout={handleLogout} />
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-end">
            {/* Left: Greeting + 4 Pastel KPI Cards */}
            <div className="xl:col-span-9 space-y-5">
              <div>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 leading-tight drop-shadow-xs">
                  Welcome back,
                  <br />
                  Reception Team! <span aria-hidden="true">👋</span>
                </h1>
                <p className="mt-1.5 text-sm font-medium text-slate-700">
                  Let's make healthcare better together · Swetha Hospitals (IST)
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                <HeroKpiCard
                  icon={Users}
                  label="Total OPs Today"
                  value={c ? c.opVisitsToday : '—'}
                  sub={
                    c
                      ? `New ${c.newPatientsToday} · Revisit ${c.revisitsToday}`
                      : 'Loading...'
                  }
                  theme="blue"
                  sparkValues={sparkOp}
                />
                <HeroKpiCard
                  icon={CheckCircle2}
                  label="Completed OPs"
                  value={c ? c.completedToday : '—'}
                  sub={c ? `${c.waitingToday} waiting in queue` : 'Loading...'}
                  theme="green"
                  sparkValues={[1, 2, 3, 2.5, 4, 3.6, 5]}
                />
                <HeroKpiCard
                  icon={Clock}
                  label="Pending Balance"
                  value={c ? formatRupees(c.pendingPaise) : '—'}
                  sub={
                    c
                      ? `${c.pendingOpToday} unpaid OP · ${c.admittedNow} IP`
                      : 'Loading...'
                  }
                  theme="amber"
                  sparkValues={[4, 3.2, 3.6, 2.9, 3.1, 2.2, 2.6]}
                />
                <HeroKpiCard
                  icon={IndianRupee}
                  label="Collections Today"
                  value={c ? formatRupees(c.collectionsPaise) : '—'}
                  sub="DEMO net (payments - refunds)"
                  theme="purple"
                  sparkValues={[0.5, 1.5, 1.2, 2.8, 3.2, 2.9, 4.5]}
                />
              </div>
            </div>

            {/* Right: Dark Navy Quick Actions Glass Panel */}
            <div className="xl:col-span-3 dark-glass-panel rounded-3xl p-4 text-white">
              <div className="mb-3 flex items-center gap-2 text-sm font-bold">
                <Zap className="h-4 w-4 text-amber-400 fill-amber-400" />
                Quick Actions
              </div>
              <div className="grid grid-cols-3 xl:grid-cols-3 gap-2">
                {quickActions.map((item) => {
                  const Icon = item.icon;
                  const cls = `flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br ${item.tile} border p-2.5 text-center hover:scale-[1.03] transition shadow-sm`;
                  return item.to ? (
                    <Link key={item.label} to={item.to} className={cls}>
                      <div className="mb-1 flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
                        <Icon className="h-4 w-4 text-white" />
                      </div>
                      <span className="text-[10px] font-semibold leading-tight text-white/95">
                        {item.label}
                      </span>
                    </Link>
                  ) : (
                    <button
                      key={item.label}
                      type="button"
                      onClick={item.action}
                      className={cls}
                    >
                      <div className="mb-1 flex h-8 w-8 items-center justify-center rounded-xl bg-white/15">
                        <Icon
                          className={`h-4 w-4 text-white ${
                            loading ? 'animate-spin' : ''
                          }`}
                        />
                      </div>
                      <span className="text-[10px] font-semibold leading-tight text-white/95">
                        {item.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MIDDLE ROW: Weekly OP Chart + Live Patient Queue */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-6">
          <WeeklyOpChart
            weeklyOp={summary?.weeklyOp}
            todayCount={c?.opVisitsToday || 0}
          />
        </div>

        {/* Live Patient Queue */}
        <section className="xl:col-span-6 glass-card rounded-3xl p-5 flex flex-col">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Users className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-slate-900">
                Patient Queue
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 border border-emerald-200">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Live
            </span>
          </div>

          {loading && !summary ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Loading queue...
            </div>
          ) : summary?.queue?.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
              <p className="text-sm font-medium text-slate-600">
                No OP visits registered today yet.
              </p>
              <Link
                to="/op/new"
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                Register First OP Visit
              </Link>
            </div>
          ) : (
            <div className="space-y-2 overflow-x-auto">
              {summary?.queue?.slice(0, 6).map((v) => {
                const statusStyle =
                  v.status === 'COMPLETED'
                    ? {
                        row: 'bg-emerald-50/75 border-emerald-200/80',
                        pill: 'text-emerald-700',
                        icon: CheckCircle2,
                        label: 'Done',
                      }
                    : v.status === 'WAITING'
                      ? {
                          row: 'bg-sky-50/80 border-sky-200/80',
                          pill: 'text-teal-700',
                          icon: Stethoscope,
                          label: 'Waiting',
                        }
                      : {
                          row: 'bg-amber-50/85 border-amber-200/80',
                          pill: 'text-amber-700',
                          icon: Hourglass,
                          label: 'Pending Pay',
                        };
                const SIcon = statusStyle.icon;

                return (
                  <div
                    key={v._id}
                    className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 ${statusStyle.row}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="inline-flex shrink-0 items-center rounded-xl bg-white px-2.5 py-1 font-mono text-xs font-extrabold text-blue-700 shadow-xs border border-blue-100">
                        #{v.token}
                      </span>
                      <div className="min-w-0">
                        <Link
                          to={`/patients/${v.patient?._id}`}
                          className="block truncate text-sm font-bold text-slate-900 hover:text-blue-700"
                        >
                          {v.patient?.name}
                        </Link>
                        <div className="text-[11px] text-slate-500 truncate">
                          {v.opNumber} · {formatTimeShortIST(v.visitAt)} ·{' '}
                          {formatRupees(v.feePaise)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 ml-auto">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold ${statusStyle.pill}`}
                      >
                        <SIcon className="h-3.5 w-3.5" />
                        {statusStyle.label}
                      </span>
                      {v.billId && (
                        <Link
                          to={`/bills/${v.billId}`}
                          className="rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 border border-slate-200 hover:bg-slate-50"
                        >
                          {v.status === 'PENDING_PAYMENT' ? 'Pay' : 'Bill'}
                        </Link>
                      )}
                      {v.status === 'WAITING' && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => markComplete(v)}
                          title="Mark Done"
                          className="rounded-lg bg-emerald-600 p-1 text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      {['PENDING_PAYMENT', 'WAITING'].includes(v.status) && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => {
                            setCancelTarget(v);
                            setCancelReason('');
                          }}
                          title="Cancel Visit"
                          className="rounded-lg bg-rose-50 p-1 text-rose-600 hover:bg-rose-100"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* BOTTOM ROW: Recent Activities + Dark Navy Security/Beds Card + Next OP Card */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Recent Activities */}
        <section className="xl:col-span-4 glass-card rounded-3xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Bell className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-slate-900">
                Recent Activities
              </h2>
            </div>
            <Link
              to="/patients"
              className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100"
            >
              View All →
            </Link>
          </div>
          <div className="space-y-3">
            {(summary?.recentActivities || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No recent audit events recorded yet.
              </p>
            ) : (
              summary.recentActivities.slice(0, 4).map((a) => {
                const meta = ACTION_META[a.action] || {
                  label: a.action,
                  color: 'bg-slate-600',
                  icon: Bell,
                };
                const AIcon = meta.icon;
                return (
                  <div
                    key={a._id}
                    className="flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${meta.color} text-white`}
                      >
                        <AIcon className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate font-medium text-slate-800">
                        {meta.label} —{' '}
                        <span className="font-mono text-slate-600">
                          {a.recordId}
                        </span>
                      </span>
                    </div>
                    <span className="shrink-0 text-[11px] text-slate-400">
                      {formatTimeShortIST(a.createdAt)}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Dark Navy Security & Bed Status Card */}
        <section className="xl:col-span-5 navy-sidebar relative overflow-hidden rounded-3xl p-6 text-white shadow-xl shadow-slate-900/20 flex items-center justify-between gap-4">
          <div className="relative z-10 max-w-xs space-y-2.5">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-white">
              <ShieldCheck className="h-4.5 w-4.5 text-sky-400" />
              Secure · Reliable · Always On
            </div>
            <p className="text-xs leading-relaxed text-sky-100/80">
              ACID MongoDB replica set transactions protect every OP registration,
              bed allocation, and payment.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold">
              <Link
                to="/beds"
                className="rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 text-emerald-200 hover:bg-emerald-500/30"
              >
                {c?.beds.AVAILABLE ?? 0} Free Beds
              </Link>
              <Link
                to="/beds"
                className="rounded-lg bg-rose-500/20 border border-rose-400/40 px-2.5 py-1 text-rose-200 hover:bg-rose-500/30"
              >
                {c?.beds.OCCUPIED ?? 0} Occupied
              </Link>
              <Link
                to="/beds"
                className="rounded-lg bg-amber-500/20 border border-amber-400/40 px-2.5 py-1 text-amber-200 hover:bg-amber-500/30"
              >
                {c?.beds.CLEANING ?? 0} Cleaning
              </Link>
            </div>
          </div>

          <div className="relative z-10 hidden sm:flex flex-col items-center justify-center shrink-0">
            <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-sky-400/30 to-blue-600/30 ring-2 ring-sky-300/40 shadow-2xl shadow-sky-400/30">
              <ShieldCheck className="h-12 w-12 text-sky-200" />
            </div>
            <span className="mt-2 rounded-full bg-blue-600/80 border border-sky-300/40 px-3 py-0.5 text-[10px] font-bold text-white">
              DEMO · 20 Beds
            </span>
          </div>

          {/* Decorative bottom pulse */}
          <svg
            viewBox="0 0 400 40"
            className="pointer-events-none absolute bottom-1 left-0 w-full h-10 opacity-40"
            fill="none"
          >
            <path
              d="M0 24 H130 L145 10 L160 35 L178 4 L196 34 L212 24 H400"
              stroke="#38bdf8"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </section>

        {/* Next OP Card */}
        <section className="xl:col-span-3 glass-card rounded-3xl p-5 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Trophy className="h-4 w-4 text-amber-500" />
                Next OP
              </div>
              {nextOp ? (
                <>
                  <div className="mt-1.5 text-2xl font-extrabold text-blue-700 font-mono">
                    #{nextOp.token}
                  </div>
                  <div className="mt-1 text-[11px] font-medium text-slate-500">
                    Next Patient
                  </div>
                  <div className="text-sm font-bold text-slate-900 truncate max-w-[140px]">
                    {nextOp.patient?.name}
                  </div>
                </>
              ) : (
                <>
                  <div className="mt-1.5 text-xl font-extrabold text-slate-800">
                    All Clear
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {summary?.activeAdmissions?.length || 0} active IP patients
                  </div>
                </>
              )}
            </div>

            {/* Circular Amber Progress Ring */}
            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-amber-50">
              <svg viewBox="0 0 36 36" className="h-20 w-20 -rotate-90">
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  stroke="#e2e8f0"
                  strokeWidth="3"
                />
                <circle
                  cx="18"
                  cy="18"
                  r="15.5"
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray="97.4"
                  strokeDashoffset={nextOp ? '28' : '97.4'}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <Hourglass className="h-4 w-4 text-slate-700" />
                <span className="mt-0.5 text-[10px] font-extrabold text-slate-900">
                  {c?.waitingToday || 0} wait
                </span>
              </div>
            </div>
          </div>

          {nextOp ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => markComplete(nextOp)}
              className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-blue-500 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/30 hover:from-blue-800 hover:to-blue-600 disabled:opacity-60 transition"
            >
              <Megaphone className="h-4 w-4" />
              Call Next (#{nextOp.token})
            </button>
          ) : (
            <Link
              to="/op/new"
              className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-700 to-blue-500 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/30 hover:from-blue-800 hover:to-blue-600 transition"
            >
              <Plus className="h-4 w-4" />
              Register New OP
            </Link>
          )}
        </section>
      </div>

      {/* Cancel Visit Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        title={`Cancel OP Visit ${cancelTarget?.opNumber || ''}`}
        onClose={() => setCancelTarget(null)}
      >
        <form onSubmit={confirmCancel} className="space-y-4">
          <p className="text-sm text-slate-600">
            Cancelling this visit removes it from today's queue. A cancelled OP visit
            does <strong>not</strong> start a 20-day free revisit window.
          </p>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Cancellation reason *
            </label>
            <textarea
              required
              minLength={3}
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g. Patient left before consultation / entered by mistake"
              className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Keep Visit
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {saving ? 'Cancelling...' : 'Confirm Cancel'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
