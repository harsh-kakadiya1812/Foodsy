import { Link, Route, Routes } from 'react-router-dom';
import Navbar from './components/common/Navbar';
import ProtectedRoute from './components/common/ProtectedRoute';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import HomePage from './pages/customer/HomePage';
import RestaurantPage from './pages/customer/RestaurantPage';
import CartPage from './pages/customer/CartPage';
import CheckoutPage from './pages/customer/CheckoutPage';
import OrdersPage from './pages/customer/OrdersPage';
import TrackOrderPage from './pages/customer/TrackOrderPage';
import ProfilePage from './pages/customer/ProfilePage';
import DeliveryDashboard from './pages/delivery/DeliveryDashboard';
import RestaurantDashboard from './pages/restaurant/RestaurantDashboard';
import ManageMenuPage from './pages/restaurant/ManageMenuPage';
import RestaurantSettingsPage from './pages/restaurant/RestaurantSettingsPage';
import AdminDashboard from './pages/admin/AdminDashboard';

export default function App() {
  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/restaurants/:id" element={<RestaurantPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route
          path="/checkout"
          element={
            <ProtectedRoute allowedRoles={['CUSTOMER']}>
              <CheckoutPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders"
          element={
            <ProtectedRoute allowedRoles={['CUSTOMER']}>
              <OrdersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/orders/:id"
          element={
            <ProtectedRoute allowedRoles={['CUSTOMER']}>
              <TrackOrderPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <ProtectedRoute allowedRoles={['CUSTOMER']}>
              <ProfilePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/delivery"
          element={
            <ProtectedRoute allowedRoles={['DRIVER']}>
              <DeliveryDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/restaurant/dashboard"
          element={
            <ProtectedRoute allowedRoles={['RESTAURANT']}>
              <RestaurantDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/restaurant/menu"
          element={
            <ProtectedRoute allowedRoles={['RESTAURANT']}>
              <ManageMenuPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/restaurant/settings"
          element={
            <ProtectedRoute allowedRoles={['RESTAURANT']}>
              <RestaurantSettingsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['ADMIN']}>
              <AdminDashboard />
            </ProtectedRoute>
          }
        />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="*"
          element={
            <main className="max-w-md mx-auto my-16 px-4">
              <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center shadow-sm">
                <h1 className="text-xl font-bold text-gray-900">Page Not Found</h1>
                <p className="text-sm text-gray-500 mt-1.5">
                  This page does not exist or is not available yet.
                </p>
                <Link
                  to="/"
                  className="inline-block mt-5 px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors"
                >
                  Back to Home
                </Link>
              </div>
            </main>
          }
        />
      </Routes>
    </div>
  );
}
