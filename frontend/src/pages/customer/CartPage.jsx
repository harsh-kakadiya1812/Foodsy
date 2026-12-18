import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';

export default function CartPage() {
  const {
    restaurant,
    items,
    subtotal,
    deliveryFee,
    tax,
    total,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  if (isAuthenticated && user?.role !== 'CUSTOMER') {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center shadow-sm">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 mb-4">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-gray-900">Customer Account Required</h1>
          <p className="text-sm text-gray-500 mt-1.5 max-w-sm mx-auto">
            Only Customer accounts can add items to a cart and place orders. You are currently signed in as{' '}
            <span className="font-semibold text-gray-700">{user?.role}</span>.
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors"
          >
            Back to Home
          </Link>
        </div>
      </main>
    );
  }

  const handleCheckout = () => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: { pathname: '/checkout' } } });
      return;
    }
    navigate('/checkout');
  };

  if (items.length === 0) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center shadow-sm">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-orange-50 text-orange-500 mb-4">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-gray-900">Your cart is empty</h1>
          <p className="text-sm text-gray-500 mt-1.5 max-w-sm mx-auto">
            Looks like you haven&apos;t added any dishes yet. Explore restaurants to start an order.
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors"
          >
            <UtensilsCrossed className="w-4 h-4" />
            Browse Restaurants
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center justify-between gap-4 mb-6">
        <Link
          to={restaurant?._id ? `/restaurants/${restaurant._id}` : '/'}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-orange-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          {restaurant?.name ? `Back to ${restaurant.name}` : 'Back to Restaurants'}
        </Link>

        <button
          type="button"
          onClick={clearCart}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear Cart
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Cart Items */}
        <section className="lg:col-span-2 bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
          {restaurant && (
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/70 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-wide text-gray-400 font-semibold">
                  Ordering from
                </p>
                <h1 className="text-lg font-bold text-gray-900">{restaurant.name}</h1>
                {restaurant.address && (
                  <p className="text-xs text-gray-500 mt-0.5">{restaurant.address}</p>
                )}
              </div>
              <Link
                to={`/restaurants/${restaurant._id}`}
                className="text-xs font-semibold text-orange-600 hover:text-orange-700"
              >
                + Add more items
              </Link>
            </div>
          )}

          <ul className="divide-y divide-gray-100">
            {items.map((item) => (
              <li key={item._id} className="px-6 py-4 flex items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <span
                    title={item.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
                    className={`mt-1 inline-flex items-center justify-center w-4 h-4 rounded-sm border shrink-0 ${
                      item.isVeg ? 'border-green-600' : 'border-red-600'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        item.isVeg ? 'bg-green-600' : 'bg-red-600'
                      }`}
                    />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-gray-900 truncate">{item.name}</h3>
                    <p className="text-xs text-gray-500 mt-0.5">₹{item.price} each</p>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="inline-flex items-center justify-between w-24 rounded-lg border border-orange-500 bg-orange-50 text-orange-700 overflow-hidden">
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${item.name}`}
                      onClick={() => updateQuantity(item._id, item.quantity - 1)}
                      className="p-1.5 hover:bg-orange-100 transition-colors cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-xs font-bold tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${item.name}`}
                      onClick={() => updateQuantity(item._id, item.quantity + 1)}
                      className="p-1.5 hover:bg-orange-100 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <span className="w-16 text-right text-sm font-semibold text-gray-900 tabular-nums">
                    ₹{(item.price * item.quantity).toFixed(2).replace(/\.00$/, '')}
                  </span>

                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => removeItem(item._id)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Bill Summary */}
        <aside className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
          <h2 className="text-base font-bold text-gray-900 mb-4">Bill Details</h2>

          <div className="space-y-2.5 text-sm text-gray-600">
            <div className="flex items-center justify-between">
              <span>Item Total</span>
              <span className="font-medium text-gray-900">₹{subtotal}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Delivery Fee</span>
              <span className="font-medium text-gray-900">
                {deliveryFee === 0 ? (
                  <span className="text-green-600 font-semibold">FREE</span>
                ) : (
                  `₹${deliveryFee}`
                )}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>GST (5%)</span>
              <span className="font-medium text-gray-900">₹{tax}</span>
            </div>

            {subtotal > 0 && subtotal < 499 && (
              <p className="text-xs text-orange-600 bg-orange-50 rounded-lg px-3 py-2 mt-2">
                Add ₹{(499 - subtotal).toFixed(0)} more for FREE delivery!
              </p>
            )}

            <div className="border-t border-gray-200 pt-3 mt-3 flex items-center justify-between text-base font-bold text-gray-900">
              <span>To Pay</span>
              <span>₹{total}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCheckout}
            className="w-full mt-6 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors cursor-pointer"
          >
            <span>{isAuthenticated ? 'Proceed to Checkout' : 'Login to Checkout'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </aside>
      </div>
    </main>
  );
}
