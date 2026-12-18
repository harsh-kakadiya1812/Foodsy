import { useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { CheckCircle2, Loader2, UtensilsCrossed, XCircle } from 'lucide-react';
import { api } from './api/api';
import Navbar from './components/common/Navbar';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import { useAuth } from './context/AuthContext';

function HomeShell() {
  const { user, isAuthenticated } = useAuth();
  const [health, setHealth] = useState({ loading: true, data: null, error: null });

  useEffect(() => {
    let active = true;
    api
      .get('/health')
      .then((data) => {
        if (active) setHealth({ loading: false, data, error: null });
      })
      .catch((err) => {
        if (active) setHealth({ loading: false, data: null, error: err.message });
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-gray-50 flex flex-col items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-gray-200 p-8 text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-orange-100 text-orange-600 mb-4">
          <UtensilsCrossed className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">Foodsy</h1>
        <p className="text-sm text-gray-500 mt-1">
          {isAuthenticated
            ? `Signed in as ${user.name} (${user.role})`
            : 'MERN Food Delivery Platform'}
        </p>

        <div className="mt-6 p-4 rounded-xl bg-gray-50 border border-gray-200 text-left">
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
            System Health
          </p>
          {health.loading ? (
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Loader2 className="w-4 h-4 animate-spin text-orange-500" />
              Checking backend connection...
            </div>
          ) : health.error ? (
            <div className="flex items-center gap-2 text-sm text-red-600">
              <XCircle className="w-4 h-4 shrink-0" />
              <span>Backend unreachable: {health.error}</span>
            </div>
          ) : (
            <div className="space-y-1 text-sm text-gray-700">
              <div className="flex items-center gap-2 text-green-700 font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>API Status: {health.data.status}</span>
              </div>
              <p className="text-xs text-gray-500 pl-6">
                MongoDB: <span className="font-medium text-gray-700">{health.data.db}</span>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <Routes>
        <Route path="/" element={<HomeShell />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Routes>
    </div>
  );
}
