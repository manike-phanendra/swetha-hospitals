import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BedDouble } from 'lucide-react';
import { api, errorMessage, formatRupees, ROOM_LABELS } from '../lib/api';
import { PageHeader, ErrorBanner, PatientPicker, StatusBadge } from '../components/Ui';

export default function NewAdmissionPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialPatientId = params.get('patient');

  const [patient, setPatient] = useState(null);
  const [beds, setBeds] = useState([]);
  const [roomType, setRoomType] = useState('');
  const [floor, setFloor] = useState('');
  const [selectedBed, setSelectedBed] = useState(null);
  const [doctorName, setDoctorName] = useState('Dr. Ananya Reddy');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadBeds = async () => {
    try {
      const { data } = await api.get('/beds', {
        params: {
          status: 'AVAILABLE',
          ...(roomType ? { roomType } : {}),
          ...(floor ? { floor } : {}),
        },
      });
      setBeds(data);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  useEffect(() => {
    loadBeds();
  }, [roomType, floor]);

  useEffect(() => {
    if (!initialPatientId) return;
    api
      .get(`/patients/${initialPatientId}`)
      .then(({ data }) => setPatient(data.patient))
      .catch((err) => setError(errorMessage(err)));
  }, [initialPatientId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!patient) return setError('Select a patient');
    if (!selectedBed) return setError('Select an available bed');
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/admissions', {
        patient: patient._id,
        bed: selectedBed._id,
        doctorName,
        reason,
      });
      navigate(`/admissions/${data._id}`);
    } catch (err) {
      setError(errorMessage(err));
      setSelectedBed(null);
      loadBeds();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Admit IP Patient"
        subtitle="Only AVAILABLE beds are shown. Bed allocation and IP number creation run atomically in one transaction."
        actions={
          <Link
            to="/beds"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Bed Board
          </Link>
        }
      />

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-500">
            1. Select Patient
          </h2>
          <PatientPicker selected={patient} onSelect={setPatient} />
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              2. Pick Available Bed
            </h2>
            <div className="flex gap-2">
              <select
                value={roomType}
                onChange={(e) => {
                  setRoomType(e.target.value);
                  setSelectedBed(null);
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium focus:border-teal-600 focus:outline-none"
              >
                <option value="">All Room Types</option>
                <option value="NON_AC">Non-AC (₹1,500/day)</option>
                <option value="AC">AC Room (₹2,000/day)</option>
                <option value="ICU">ICU (₹2,000/day)</option>
              </select>
              <select
                value={floor}
                onChange={(e) => {
                  setFloor(e.target.value);
                  setSelectedBed(null);
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium focus:border-teal-600 focus:outline-none"
              >
                <option value="">All Floors</option>
                <option value="Ground">Ground Floor</option>
                <option value="First">First Floor</option>
              </select>
            </div>
          </div>

          {beds.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              No AVAILABLE beds match the selected filters.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
              {beds.map((bed) => {
                const isSelected = selectedBed?._id === bed._id;
                return (
                  <button
                    key={bed._id}
                    type="button"
                    onClick={() => setSelectedBed(bed)}
                    className={`rounded-xl border-2 p-3 text-left transition ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50 ring-2 ring-teal-200'
                        : 'border-slate-200 bg-white hover:border-teal-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-base font-bold text-slate-900">
                        {bed.bedCode}
                      </span>
                      <BedDouble
                        className={`h-4 w-4 ${
                          isSelected ? 'text-teal-700' : 'text-slate-400'
                        }`}
                      />
                    </div>
                    <div className="mt-1">
                      <StatusBadge
                        status={bed.roomType}
                        label={ROOM_LABELS[bed.roomType]}
                      />
                    </div>
                    <div className="mt-1.5 text-[11px] text-slate-600">
                      {bed.floor} · {formatRupees(bed.ratePaise)}/day
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Admitting Doctor
            </label>
            <input
              type="text"
              value={doctorName}
              onChange={(e) => setDoctorName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Admission Reason
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Observation / fever management"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving || !patient || !selectedBed}
            className="rounded-xl bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
          >
            {saving
              ? 'Admitting...'
              : selectedBed
                ? `Confirm Admission → Bed ${selectedBed.bedCode}`
                : 'Select Patient & Bed'}
          </button>
        </div>
      </form>
    </div>
  );
}
