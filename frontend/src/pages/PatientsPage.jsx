import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, UserPlus, Phone, ArrowRight } from 'lucide-react';
import { api, errorMessage, formatDateIST } from '../lib/api';
import { PageHeader, ErrorBanner } from '../components/Ui';
import { RegisterPatientModal } from '../components/RegisterPatientModal';

export default function PatientsPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const load = async (q = query) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/patients', { params: { q } });
      setPatients(data);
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

  // Count how many rows share the same phone number so we can highlight family matches
  const phoneCounts = patients.reduce((acc, p) => {
    acc[p.phone] = (acc[p.phone] || 0) + 1;
    return acc;
  }, {});

  return (
    <div>
      <PageHeader
        title="Patient Registry"
        subtitle="Search by Patient ID, phone number, or name. Shared family phone numbers show all matches."
        actions={
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-teal-700"
          >
            <UserPlus className="h-4 w-4" />
            Register New Patient
          </button>
        }
      />

      <ErrorBanner message={error} onDismiss={() => setError('')} />

      <div className="mb-5 relative max-w-xl">
        <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search SWP-000001, 9876543210, or patient name..."
          className="w-full rounded-xl border border-slate-300 bg-white py-3 pr-4 pl-11 text-sm shadow-xs focus:border-teal-600 focus:ring-2 focus:ring-teal-100 focus:outline-none"
        />
      </div>

      <div className="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading patients...
          </div>
        ) : patients.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-slate-500">
              No patients match "{query}".
            </p>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-teal-100"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Register this patient
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3.5">Patient ID</th>
                  <th className="px-4 py-3.5">Name</th>
                  <th className="px-4 py-3.5">Age / Gender</th>
                  <th className="px-4 py-3.5">Phone</th>
                  <th className="px-4 py-3.5">Blood Group</th>
                  <th className="px-4 py-3.5">Registered</th>
                  <th className="px-6 py-3.5 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {patients.map((p) => (
                  <tr key={p._id} className="hover:bg-slate-50">
                    <td className="px-6 py-4 font-mono text-xs font-semibold text-teal-700">
                      {p.patientId}
                    </td>
                    <td className="px-4 py-4 font-semibold text-slate-900">
                      {p.name}
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      {p.ageYears ?? '—'} yrs · {p.gender}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-2 text-slate-700">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        <span className="font-mono text-xs">{p.phone}</span>
                        {phoneCounts[p.phone] > 1 && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                            Shared ({phoneCounts[p.phone]})
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      {p.bloodGroup || 'Unknown'}
                    </td>
                    <td className="px-4 py-4 text-xs text-slate-500">
                      {formatDateIST(p.createdAt)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <Link
                        to={`/patients/${p._id}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-teal-600 hover:text-white transition"
                      >
                        Open
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <RegisterPatientModal
        open={modalOpen}
        initialQuery={query}
        onClose={() => setModalOpen(false)}
        onCreated={(data) => navigate(`/patients/${data._id}`)}
      />
    </div>
  );
}
