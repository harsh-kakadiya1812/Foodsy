import { Link, useNavigate } from 'react-router-dom';
import { LogOut, ShoppingCart, User as UserIcon, UtensilsCrossed } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

const ROLE_LINKS = {
  CUSTOMER: [
    { to: '/', label: 'Home' },
    { to: '/orders', label: 'Orders' },
    { to: '/profile', label: 'Profile' },
  ],
  RESTAURANT: [
    { to: '/restaurant/dashboard', label: 'Dashboard' },
    { to: '/restaurant/menu', label: 'Menu' },
    { to: '/restaurant/settings', label: 'Settings' },
  ],
  DRIVER: [{ to: '/delivery', label: 'Deliveries' }],
  ADMIN: [{ to: '/admin', label: 'Admin' }],
};

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navLinks = isAuthenticated ? ROLE_LINKS[user.role] || [] : [];
  const showCartLink = !isAuthenticated || user?.role === 'CUSTOMER';

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2 text-gray-900 font-bold text-xl">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-orange-600 text-white">
            <UtensilsCrossed className="w-5 h-5" />
          </span>
          <span>Foodsy</span>
        </Link>

        <nav className="flex items-center gap-4 sm:gap-6">
          {navLinks.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="text-sm font-medium text-gray-600 hover:text-orange-600 transition-colors"
            >
              {item.label}
            </Link>
          ))}

          {showCartLink && (
            <Link
              to="/cart"
              className="relative inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-orange-600 transition-colors"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Cart</span>
              {itemCount > 0 && (
                <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-orange-600 text-white text-xs font-semibold">
                  {itemCount}
                </span>
              )}
            </Link>
          )}

          {isAuthenticated ? (
            <div className="flex items-center gap-3 pl-2 border-l border-gray-200">
              <div className="hidden sm:flex items-center gap-2 text-sm text-gray-700">
                <UserIcon className="w-4 h-4 text-gray-400" />
                <span className="font-medium">{user.name}</span>
                {(user.role === 'RESTAURANT' || user.role === 'ADMIN') && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 font-medium">
                    {user.role}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="px-3 py-1.5 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="px-3.5 py-1.5 rounded-lg text-sm font-medium bg-orange-600 text-white hover:bg-orange-700 transition-colors"
              >
                Sign Up
              </Link>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
