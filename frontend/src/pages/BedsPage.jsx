import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Sparkles, Wrench, CheckCircle2 } from 'lucide-react';
import { api, errorMessage, formatRupees, ROOM_LABELS } from '../lib/api';
import { PageHeader, StatusBadge, ErrorBanner } from '../components/Ui';

const CARD_STYLES = {
  AVAILABLE: 'border-emerald-300 bg-emerald-50/70',
  OCCUPIED: 'border-rose-300 bg-rose-50/70',
  CLEANING: 'border-amber-300 bg-amber-50/70',
  MAINTENANCE: 'border-slate-300 bg-slate-100',
};

export default function BedsPage() {
  const [beds, setBeds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/beds');
      setBeds(data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const changeStatus = async (bed, status) => {
    setBusyId(bed._id);
    setError('');
    try {
      await api.patch(`/beds/${bed._id}/status`, {
        status,
        reason: `Status updated from bed board to ${status}`,
      });
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const floors = ['Ground', 'First'];

  const counts = beds.reduce((acc, b) => {
    acc[b.status] = (acc[b.status] || 0) + 1;
    return acc;
  }, {});

  return (
    <div>
      <PageHeader
        title="Bed Board (20 Beds)"
        subtitle="G01–G07 Non-AC (₹1,500/day) · G08–G10 & F01–F07 AC (₹2,000/day) · F08–F10 ICU (₹2,000/day)"
        actions={
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        }
      />

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      {/* Summary pills */}
      <div className="mb-6 flex flex-wrap gap-3">
        {['AVAILABLE', 'OCCUPIED', 'CLEANING', 'MAINTENANCE'].map((st) => (
          <div
            key={st}
            className="flex items-center gap-2 rounded-xl bg-white px-4 py-2 shadow-xs ring-1 ring-slate-200 text-sm"
          >
            <StatusBadge status={st} />
            <span className="font-bold text-slate-900">{counts[st] || 0}</span>
          </div>
        ))}
      </div>

      {floors.map((floor) => {
        const floorBeds = beds.filter((b) => b.floor === floor);
        return (
          <section key={floor} className="mb-8">
            <h2 className="mb-3 text-base font-semibold text-slate-800">
              {floor} Floor ({floorBeds.length} beds)
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {floorBeds.map((bed) => (
                <div
                  key={bed._id}
                  className={`rounded-2xl border-2 p-4 shadow-xs transition flex flex-col justify-between ${
                    CARD_STYLES[bed.status]
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-lg font-bold text-slate-900">
                        {bed.bedCode}
                      </span>
                      <StatusBadge
                        status={bed.roomType}
                        label={ROOM_LABELS[bed.roomType]}
                      />
                    </div>
                    <div className="mt-1 text-xs text-slate-600">
                      {formatRupees(bed.ratePaise)} / day
                    </div>
                    <div className="mt-3">
                      <StatusBadge status={bed.status} />
                    </div>
                    {bed.occupant && (
                      <Link
                        to={`/admissions/${bed.occupant.admissionId}`}
                        className="mt-3 block rounded-lg bg-white/80 p-2 text-xs hover:bg-white ring-1 ring-rose-200"
                      >
                        <div className="font-semibold text-slate-900 truncate">
                          {bed.occupant.patient?.name}
                        </div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {bed.occupant.ipNumber}
                        </div>
                      </Link>
                    )}
                  </div>

                  {/* Actions */}
                  {bed.status !== 'OCCUPIED' && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {bed.status === 'CLEANING' && (
                        <button
                          type="button"
                          disabled={busyId === bed._id}
                          onClick={() => changeStatus(bed, 'AVAILABLE')}
                          className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          Mark Cleaned
                        </button>
                      )}
                      {bed.status === 'AVAILABLE' && (
                        <button
                          type="button"
                          disabled={busyId === bed._id}
                          onClick={() => changeStatus(bed, 'MAINTENANCE')}
                          className="inline-flex w-full items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <Wrench className="h-3.5 w-3.5" />
                          Maintenance
                        </button>
                      )}
                      {bed.status === 'MAINTENANCE' && (
                        <button
                          type="button"
                          disabled={busyId === bed._id}
                          onClick={() => changeStatus(bed, 'AVAILABLE')}
                          className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Restore Available
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
