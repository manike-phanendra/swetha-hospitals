import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import PatientsPage from './pages/PatientsPage';
import PatientDetailPage from './pages/PatientDetailPage';
import NewOpVisitPage from './pages/NewOpVisitPage';
import NewAdmissionPage from './pages/NewAdmissionPage';
import BedsPage from './pages/BedsPage';
import AdmissionDetailPage from './pages/AdmissionDetailPage';
import NewLabOrderPage from './pages/NewLabOrderPage';
import BillDetailPage from './pages/BillDetailPage';
import ReceiptPage from './pages/ReceiptPage';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Checking session...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<DashboardPage />} />
            <Route path="/patients" element={<PatientsPage />} />
            <Route path="/patients/:id" element={<PatientDetailPage />} />
            <Route path="/op/new" element={<NewOpVisitPage />} />
            <Route path="/ip/new" element={<NewAdmissionPage />} />
            <Route path="/beds" element={<BedsPage />} />
            <Route path="/admissions/:id" element={<AdmissionDetailPage />} />
            <Route path="/lab/new" element={<NewLabOrderPage />} />
            <Route path="/bills/:id" element={<BillDetailPage />} />
            <Route path="/receipt/:id" element={<ReceiptPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
