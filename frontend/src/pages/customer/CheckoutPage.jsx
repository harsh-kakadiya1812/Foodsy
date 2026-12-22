import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Loader2,
  MapPin,
  QrCode,
  ShoppingBag,
} from 'lucide-react';
import { createOrder, createUpiIntent, updateOrderPayment } from '../../api/api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import UpiPaymentPanel from '../../components/customer/UpiPaymentPanel';
import LocationPicker from '../../components/common/LocationPicker';

const EMPTY_ADDRESS = {
  label: 'Home',
  street: '',
  city: '',
  pincode: '',
  location: null,
};

export default function CheckoutPage() {
  const { user } = useAuth();
  const { restaurant, items, subtotal, deliveryFee, tax, total, clearCart } = useCart();

  const savedAddresses = user?.addresses || [];
  const defaultIndex = Math.max(
    0,
    savedAddresses.findIndex((addr) => addr.isDefault)
  );

  const [useNewAddress, setUseNewAddress] = useState(savedAddresses.length === 0);
  const [selectedAddressIdx, setSelectedAddressIdx] = useState(defaultIndex);
  const [newAddress, setNewAddress] = useState(EMPTY_ADDRESS);
  const [paymentMethod, setPaymentMethod] = useState('UPI_QR');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const [pendingIntent, setPendingIntent] = useState(null);
  const [placedOrder, setPlacedOrder] = useState(null);
  const [upiUri, setUpiUri] = useState('');
  const [upiPayee, setUpiPayee] = useState(null);
  const [switchingToCod, setSwitchingToCod] = useState(false);
  const [switchingToUpi, setSwitchingToUpi] = useState(false);

  const handleAddressChange = (e) => {
    const { name, value } = e.target;
    const sanitizedValue =
      name === 'pincode' ? value.replace(/\D/g, '').slice(0, 6) : value;
    setNewAddress((prev) => ({ ...prev, [name]: sanitizedValue }));
  };

  const handleNewAddressLocationChange = useCallback((coords, addressInfo) => {
    setNewAddress((prev) => ({
      ...prev,
      location: coords,
      ...(addressInfo?.street ? { street: addressInfo.street } : {}),
      ...(addressInfo?.city ? { city: addressInfo.city } : {}),
      ...(addressInfo?.pincode ? { pincode: addressInfo.pincode } : {}),
    }));
  }, []);

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError(null);

    const deliveryAddress = useNewAddress
      ? newAddress
      : savedAddresses[selectedAddressIdx];

    if (
      !deliveryAddress?.label?.trim() ||
      !deliveryAddress?.street?.trim() ||
      !deliveryAddress?.city?.trim() ||
      !deliveryAddress?.pincode?.trim()
    ) {
      setError('Please provide a complete delivery address (label, street, city, and pincode).');
      return;
    }

    if (!/^\d{6}$/.test(deliveryAddress.pincode.trim())) {
      setError('Please enter a valid 6-digit numeric pincode.');
      return;
    }

    setSubmitting(true);
    try {
      const orderPayload = {
        restaurantId: restaurant._id,
        items: items.map((item) => ({
          menuItemId: item._id,
          quantity: item.quantity,
        })),
        deliveryAddress: {
          label: deliveryAddress.label.trim(),
          street: deliveryAddress.street.trim(),
          city: deliveryAddress.city.trim(),
          pincode: deliveryAddress.pincode.trim(),
          ...(deliveryAddress.location ? { location: deliveryAddress.location } : {}),
        },
      };

      if (paymentMethod === 'UPI_QR') {
        const data = await createUpiIntent(orderPayload);
        setPendingIntent(data.intent);
        setUpiUri(data.upiUri || '');
        setUpiPayee(data.payee || null);
      } else {
        const data = await createOrder({
          ...orderPayload,
          paymentMethod: 'COD',
        });
        setPlacedOrder(data.order);
        clearCart();
      }
    } catch (err) {
      setError(err.message || 'Failed to place order');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpiPaymentSuccess = (updatedOrder) => {
    setPendingIntent(null);
    setPlacedOrder(updatedOrder);
    setUpiUri('');
    setUpiPayee(null);
    clearCart();
  };

  const handleCancelPendingAndBack = () => {
    setPendingIntent(null);
    setUpiUri('');
    setUpiPayee(null);
  };

  const handleSwitchPendingToCod = async () => {
    if (!pendingIntent || !restaurant?._id) return;
    setError(null);
    setSwitchingToCod(true);
    try {
      const data = await createOrder({
        restaurantId: restaurant._id,
        items: items.map((item) => ({
          menuItemId: item._id,
          quantity: item.quantity,
        })),
        deliveryAddress: pendingIntent.deliveryAddress,
        paymentMethod: 'COD',
      });
      setPendingIntent(null);
      setPlacedOrder(data.order);
      setUpiUri('');
      setUpiPayee(null);
      clearCart();
    } catch (err) {
      setError(err.message || 'Failed to switch to Cash on Delivery');
    } finally {
      setSwitchingToCod(false);
    }
  };

  const handleSwitchCodToUpi = async () => {
    if (!placedOrder?._id) return;
    setError(null);
    setSwitchingToUpi(true);
    try {
      const data = await updateOrderPayment(placedOrder._id, { paymentMethod: 'UPI_QR' });
      setPlacedOrder(data.order);
      setUpiUri(data.upiUri || '');
      setUpiPayee(data.payee || null);
    } catch (err) {
      setError(err.message || 'Failed to switch to UPI payment');
    } finally {
      setSwitchingToUpi(false);
    }
  };

  // UPI payment step (no Order created yet until UTR is confirmed)
  if (pendingIntent) {
    return (
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
        {error && (
          <div className="mb-4 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 font-medium">
            {error}
          </div>
        )}
        <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-sm">
          <UpiPaymentPanel
            order={pendingIntent}
            upiUri={upiUri}
            upiPayee={upiPayee}
            isIntent
            onSuccess={handleUpiPaymentSuccess}
            footer={
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleCancelPendingAndBack}
                  className="text-xs font-medium text-gray-500 hover:text-orange-600 cursor-pointer"
                >
                  ← Change payment method
                </button>
                <button
                  type="button"
                  onClick={handleSwitchPendingToCod}
                  disabled={switchingToCod}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-green-600 text-green-700 bg-green-50 text-xs font-semibold hover:bg-green-100 disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {switchingToCod ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Banknote className="w-3.5 h-3.5" />
                  )}
                  <span>Switch to COD &amp; Place Order</span>
                </button>
              </div>
            }
          />
        </div>
      </main>
    );
  }

  // Post-order view (Order confirmed, or COD switched to UPI)
  if (placedOrder) {
    const isUpiPending =
      placedOrder.paymentMethod === 'UPI_QR' &&
      (placedOrder.status === 'PENDING_PAYMENT' || placedOrder.paymentStatus === 'PENDING');

    return (
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-sm">
          {isUpiPending ? (
            <UpiPaymentPanel
              order={placedOrder}
              upiUri={upiUri}
              upiPayee={upiPayee}
              onSuccess={handleUpiPaymentSuccess}
              footer={
                <div className="flex justify-end">
                  <Link
                    to="/orders"
                    className="text-xs font-medium text-gray-500 hover:text-orange-600"
                  >
                    View my orders →
                  </Link>
                </div>
              }
            />
          ) : (
            <div className="text-center py-4">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-green-50 text-green-600 mb-4">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h1 className="text-2xl font-bold text-gray-900">Order Placed!</h1>
              <p className="text-sm text-gray-600 mt-1.5">
                Order <span className="font-mono font-semibold">#{placedOrder._id.slice(-6).toUpperCase()}</span> from{' '}
                <span className="font-semibold text-gray-900">
                  {placedOrder.restaurant?.name || 'Restaurant'}
                </span>{' '}
                is confirmed.
              </p>

              <div className="mt-6 bg-gray-50 rounded-xl p-4 text-left text-sm space-y-1.5 border border-gray-100">
                <div className="flex justify-between">
                  <span className="text-gray-500">Total Amount</span>
                  <span className="font-bold text-gray-900">₹{placedOrder.total}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Payment Method</span>
                  <span className="font-medium text-gray-900">
                    {placedOrder.paymentMethod === 'UPI_QR' ? 'UPI QR' : 'Cash on Delivery'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Payment Status</span>
                  <span
                    className={`font-semibold ${
                      placedOrder.paymentStatus === 'PAID'
                        ? 'text-green-600'
                        : 'text-amber-600'
                    }`}
                  >
                    {placedOrder.paymentStatus}
                  </span>
                </div>
                {placedOrder.upiTransactionRef && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">UPI Ref</span>
                    <span className="font-mono text-xs text-gray-700">
                      {placedOrder.upiTransactionRef}
                    </span>
                  </div>
                )}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {placedOrder.paymentMethod === 'COD' &&
                  placedOrder.status === 'PLACED' &&
                  placedOrder.paymentStatus === 'PENDING' && (
                    <button
                      type="button"
                      onClick={handleSwitchCodToUpi}
                      disabled={switchingToUpi}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-orange-500 text-orange-600 bg-orange-50 text-sm font-semibold hover:bg-orange-100 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {switchingToUpi ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <QrCode className="w-4 h-4" />
                      )}
                      <span>Switch to UPI &amp; Pay Now</span>
                    </button>
                  )}
                <Link
                  to={`/orders/${placedOrder._id}`}
                  className="px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors"
                >
                  Track Order
                </Link>
                <Link
                  to="/orders"
                  className="px-5 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-700 text-sm font-semibold hover:bg-gray-50 transition-colors"
                >
                  View My Orders
                </Link>
                <Link
                  to="/"
                  className="px-5 py-2.5 rounded-xl bg-gray-100 text-gray-700 text-sm font-semibold hover:bg-gray-200 transition-colors"
                >
                  Order More Food
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>
    );
  }

  // Empty cart guard
  if (items.length === 0) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center shadow-sm">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-orange-50 text-orange-500 mb-4">
            <ShoppingBag className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-gray-900">No items to checkout</h1>
          <p className="text-sm text-gray-500 mt-1.5">
            Add some dishes to your cart before proceeding to checkout.
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 mt-6 px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors"
          >
            Browse Restaurants
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <Link
        to="/cart"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-orange-600 mb-6 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Cart
      </Link>

      <h1 className="text-2xl font-bold text-gray-900 mb-6">Checkout</h1>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          {/* Delivery Address Section */}
          <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-orange-600" />
                Delivery Address
              </h2>
              {savedAddresses.length > 0 && (
                <button
                  type="button"
                  onClick={() => setUseNewAddress((prev) => !prev)}
                  className="text-xs font-semibold text-orange-600 hover:text-orange-700 cursor-pointer"
                >
                  {useNewAddress ? 'Choose Saved Address' : '+ Add New Address'}
                </button>
              )}
            </div>

            {!useNewAddress && savedAddresses.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {savedAddresses.map((addr, idx) => {
                  const selected = selectedAddressIdx === idx;
                  return (
                    <button
                      key={`${addr.label}-${idx}`}
                      type="button"
                      onClick={() => setSelectedAddressIdx(idx)}
                      className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                        selected
                          ? 'border-orange-500 bg-orange-50/50 ring-1 ring-orange-500'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wide text-gray-900">
                          {addr.label}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {addr.location?.coordinates?.length === 2 && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <MapPin className="w-2.5 h-2.5" />
                              Pin saved
                            </span>
                          )}
                          {addr.isDefault && (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                              Default
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-gray-600 mt-1">{addr.street}</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {addr.city} - {addr.pincode}
                      </p>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Address Label
                  </label>
                  <input
                    type="text"
                    name="label"
                    value={newAddress.label}
                    onChange={handleAddressChange}
                    placeholder="Home / Work"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Pincode
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    name="pincode"
                    value={newAddress.pincode}
                    onChange={handleAddressChange}
                    placeholder="e.g. 560001"
                    title="Enter a valid 6-digit numeric pincode"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Street / House No. / Landmark
                  </label>
                  <input
                    type="text"
                    name="street"
                    value={newAddress.street}
                    onChange={handleAddressChange}
                    placeholder="e.g. 42 MG Road, Near Metro Station"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    name="city"
                    value={newAddress.city}
                    onChange={handleAddressChange}
                    placeholder="e.g. Bengaluru"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <LocationPicker
                    value={newAddress.location}
                    onChange={handleNewAddressLocationChange}
                    label="Pin Delivery Location (Optional)"
                  />
                </div>
              </div>
            )}
          </section>

          {/* Payment Method Section */}
          <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
            <h2 className="text-base font-bold text-gray-900 mb-4">Payment Method</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPaymentMethod('UPI_QR')}
                className={`flex items-start gap-3 p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  paymentMethod === 'UPI_QR'
                    ? 'border-orange-500 bg-orange-50/50 ring-1 ring-orange-500'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <QrCode className="w-5 h-5 text-orange-600 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-gray-900">UPI QR Code</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Scan QR &amp; pay with any UPI app
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('COD')}
                className={`flex items-start gap-3 p-4 rounded-xl border text-left transition-all cursor-pointer ${
                  paymentMethod === 'COD'
                    ? 'border-orange-500 bg-orange-50/50 ring-1 ring-orange-500'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <Banknote className="w-5 h-5 text-green-600 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-gray-900">Cash on Delivery</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Pay cash when your order arrives
                  </p>
                </div>
              </button>
            </div>
          </section>
        </div>

        {/* Order Summary Sidebar */}
        <aside className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
          <h2 className="text-base font-bold text-gray-900">Order Summary</h2>
          {restaurant && (
            <p className="text-xs text-gray-500 mt-0.5 mb-4">{restaurant.name}</p>
          )}

          <ul className="space-y-2 text-xs text-gray-700 pb-4 border-b border-gray-100">
            {items.map((item) => (
              <li key={item._id} className="flex items-center justify-between gap-2">
                <span className="truncate">
                  {item.quantity} × {item.name}
                </span>
                <span className="font-semibold shrink-0">₹{item.price * item.quantity}</span>
              </li>
            ))}
          </ul>

          <div className="space-y-2 text-sm text-gray-600 mt-4">
            <div className="flex justify-between">
              <span>Item Total</span>
              <span className="font-medium text-gray-900">₹{subtotal}</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery Fee</span>
              <span className="font-medium text-gray-900">
                {deliveryFee === 0 ? (
                  <span className="text-green-600 font-semibold">FREE</span>
                ) : (
                  `₹${deliveryFee}`
                )}
              </span>
            </div>
            <div className="flex justify-between">
              <span>GST (5%)</span>
              <span className="font-medium text-gray-900">₹{tax}</span>
            </div>
            <div className="border-t border-gray-200 pt-3 mt-3 flex justify-between text-base font-bold text-gray-900">
              <span>To Pay</span>
              <span>₹{total}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full mt-6 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>
              {submitting
                ? 'Creating Payment...'
                : paymentMethod === 'UPI_QR'
                  ? `Proceed to UPI Pay (₹${total})`
                  : `Place COD Order (₹${total})`}
            </span>
          </button>
        </aside>
      </form>
    </main>
  );
}
