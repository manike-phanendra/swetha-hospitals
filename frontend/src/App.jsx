import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import PharmacyLayout from './components/PharmacyLayout';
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
import PharmacyDashboardPage from './pages/pharmacy/PharmacyDashboardPage';
import PharmacyBillingPage from './pages/pharmacy/PharmacyBillingPage';
import PharmacyHistoryPage from './pages/pharmacy/PharmacyHistoryPage';
import PharmacyStockPage from './pages/pharmacy/PharmacyStockPage';
import PharmacyExpiryPage from './pages/pharmacy/PharmacyExpiryPage';
import PharmacyLowStockPage from './pages/pharmacy/PharmacyLowStockPage';
import PharmacyPrescriptionsPage from './pages/pharmacy/PharmacyPrescriptionsPage';

function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-600">
        Checking session...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return (
      <Navigate to={user.role === 'PHARMACY' ? '/pharmacy' : '/'} replace />
    );
  }
  return children;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <Navigate to={user.role === 'PHARMACY' ? '/pharmacy' : '/'} replace />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          {/* Reception Portal */}
          <Route
            element={
              <ProtectedRoute roles={['RECEPTION', 'ADMIN']}>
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

          {/* Pharmacy Portal (Swetha Medicals) */}
          <Route
            path="/pharmacy"
            element={
              <ProtectedRoute roles={['PHARMACY', 'ADMIN']}>
                <PharmacyLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<PharmacyDashboardPage />} />
            <Route path="billing" element={<PharmacyBillingPage />} />
            <Route path="history" element={<PharmacyHistoryPage />} />
            <Route path="stock" element={<PharmacyStockPage />} />
            <Route path="expiry" element={<PharmacyExpiryPage />} />
            <Route path="low-stock" element={<PharmacyLowStockPage />} />
            <Route path="prescriptions" element={<PharmacyPrescriptionsPage />} />
          </Route>

          <Route path="*" element={<HomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
