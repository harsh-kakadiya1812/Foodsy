import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  Check,
  ChefHat,
  Clock,
  Loader2,
  MapPin,
  PackageCheck,
  Phone,
  QrCode,
  Receipt,
  RefreshCw,
  Star,
  Store,
  Truck,
  XCircle,
} from 'lucide-react';
import { fetchOrderById } from '../../api/api';
import { useFirebase } from '../../context/FirebaseContext';
import StatusBadge from '../../components/common/StatusBadge';
import ReviewModal from '../../components/customer/ReviewModal';
import OrderTrackingMap from '../../components/customer/OrderTrackingMap';
import { toLeafletPos } from '../../utils/geo';

const TRACKING_STEPS = [
  { key: 'PLACED', label: 'Order Placed', icon: Receipt },
  { key: 'CONFIRMED', label: 'Confirmed', icon: Check },
  { key: 'PREPARING', label: 'Preparing', icon: ChefHat },
  { key: 'READY', label: 'Ready for Pickup', icon: PackageCheck },
  { key: 'PICKED_UP', label: 'Out for Delivery', icon: Truck },
  { key: 'DELIVERED', label: 'Delivered', icon: Check },
];

const TERMINAL_STATUSES = ['DELIVERED', 'CANCELLED'];

export default function TrackOrderPage() {
  const { id } = useParams();
  const { db, isFirebaseReady } = useFirebase();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [driverLocation, setDriverLocation] = useState(null);

  const loadOrder = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setLoading(true);
      } else {
        setRefreshing(true);
      }
      setError(null);
      try {
        const data = await fetchOrderById(id);
        setOrder(data.order);
        setLastUpdated(new Date());
      } catch (err) {
        setError(err.message || 'Failed to load order tracking');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [id]
  );

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const isTerminal = order ? TERMINAL_STATUSES.includes(order.status) : false;

  useEffect(() => {
    if (!db || !isFirebaseReady || !id) return undefined;

    let isFirstSnapshot = true;
    const orderDocRef = doc(db, 'liveOrders', id);
    const unsubscribe = onSnapshot(
      orderDocRef,
      (snapshot) => {
        if (isFirstSnapshot) {
          isFirstSnapshot = false;
          return;
        }
        if (snapshot.exists()) {
          loadOrder({ silent: true });
        }
      },
      (err) => {
        console.warn('Firestore order listener error:', err.message);
      }
    );

    return () => unsubscribe();
  }, [db, isFirebaseReady, id, loadOrder]);

  useEffect(() => {
    if (!order || isTerminal || isFirebaseReady) return undefined;
    const timer = setInterval(() => {
      loadOrder({ silent: true });
    }, 30000);
    return () => clearInterval(timer);
  }, [order, isTerminal, isFirebaseReady, loadOrder]);

  const orderStatus = order?.status;

  // Direct-to-Firestore live driver location stream (zero Express hits on GPS ticks)
  useEffect(() => {
    if (!db || !isFirebaseReady || !id || orderStatus !== 'PICKED_UP') {
      return undefined;
    }

    const locationDocRef = doc(db, 'driverLocations', id);
    const unsubscribe = onSnapshot(
      locationDocRef,
      (snapshot) => {
        setDriverLocation(snapshot.exists() ? snapshot.data() : null);
      },
      (err) => {
        console.warn('Firestore driver location listener error:', err.message);
      }
    );

    return () => unsubscribe();
  }, [db, isFirebaseReady, id, orderStatus]);

  if (loading) {
    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-20 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-orange-600 mx-auto" />
        <p className="text-sm text-gray-500 mt-2">Loading live order status...</p>
      </main>
    );
  }

  if (error || !order) {
    return (
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center shadow-sm">
          <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
          <h1 className="text-lg font-bold text-gray-900">Unable to load order</h1>
          <p className="text-sm text-red-600 mt-1">{error || 'Order not found'}</p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <Link
              to="/orders"
              className="px-4 py-2 rounded-xl border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Back to Orders
            </Link>
            <button
              type="button"
              onClick={() => loadOrder()}
              className="px-4 py-2 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 cursor-pointer"
            >
              Try Again
            </button>
          </div>
        </div>
      </main>
    );
  }

  const currentStepIndex = TRACKING_STEPS.findIndex((s) => s.key === order.status);
  const orderCode = `#${order._id.slice(-6).toUpperCase()}`;

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <Link
            to="/orders"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-orange-600 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to My Orders</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold text-gray-900">
              Order <span className="font-mono">{orderCode}</span>
            </h1>
            <StatusBadge status={order.status} />
          </div>
          {lastUpdated && (
            <div className="text-xs text-gray-500 mt-1 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {isTerminal
                    ? `Last updated ${lastUpdated.toLocaleTimeString()}`
                    : isFirebaseReady
                    ? `Real-time via Firebase • Last updated ${lastUpdated.toLocaleTimeString()}`
                    : `Live sync connecting… • Last checked ${lastUpdated.toLocaleTimeString()}`}
                </span>
              </span>
              {!isTerminal && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    isFirebaseReady
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      isFirebaseReady ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                    }`}
                  />
                  {isFirebaseReady ? 'Live' : 'Fallback'}
                </span>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => loadOrder({ silent: true })}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60 transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Live Delivery Map */}
      {order.status !== 'CANCELLED' && order.status !== 'PENDING_PAYMENT' && (
        <OrderTrackingMap
          restaurantPos={toLeafletPos(order.restaurant?.location)}
          customerPos={toLeafletPos(order.deliveryAddress?.location)}
          driverLocation={order.status === 'PICKED_UP' ? driverLocation : null}
          restaurantName={order.restaurant?.name || 'Restaurant'}
          orderStatus={order.status}
        />
      )}

      {/* Status Timeline / Special Banners */}
      <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm mb-6">
        {order.status === 'CANCELLED' ? (
          <div className="flex items-center gap-3 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700">
            <XCircle className="w-6 h-6 shrink-0" />
            <div>
              <p className="font-bold text-sm">Order Cancelled</p>
              <p className="text-xs mt-0.5">
                This order was cancelled and will not be prepared or delivered.
              </p>
            </div>
          </div>
        ) : order.status === 'PENDING_PAYMENT' ? (
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
            <div>
              <p className="font-bold text-sm">Payment Pending</p>
              <p className="text-xs mt-0.5">
                Complete your UPI payment on the Orders page so the restaurant can confirm your order.
              </p>
            </div>
            <Link
              to="/orders"
              className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700"
            >
              Complete Payment
            </Link>
          </div>
        ) : (
          <div>
            <h2 className="text-sm font-bold text-gray-900 mb-5">Order Progress</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
              {TRACKING_STEPS.map((step, idx) => {
                const Icon = step.icon;
                const isCompleted = currentStepIndex > idx || order.status === 'DELIVERED';
                const isCurrent = currentStepIndex === idx && order.status !== 'DELIVERED';

                return (
                  <div
                    key={step.key}
                    className={`flex flex-col items-center text-center p-3 rounded-xl border transition-colors ${
                      isCurrent
                        ? 'border-orange-400 bg-orange-50'
                        : isCompleted
                        ? 'border-emerald-200 bg-emerald-50/70'
                        : 'border-gray-100 bg-gray-50 opacity-60'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center mb-2 ${
                        isCurrent
                          ? 'bg-orange-600 text-white'
                          : isCompleted
                          ? 'bg-emerald-600 text-white'
                          : 'bg-gray-200 text-gray-500'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <span
                      className={`text-xs font-semibold leading-tight ${
                        isCurrent
                          ? 'text-orange-700'
                          : isCompleted
                          ? 'text-emerald-800'
                          : 'text-gray-500'
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        {/* Restaurant & Delivery Partner */}
        <section className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">
              Restaurant
            </p>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-gray-900 text-sm">
                  {order.restaurant?.name || 'Restaurant'}
                </p>
                {order.restaurant?.address && (
                  <p className="text-xs text-gray-500 mt-0.5">{order.restaurant.address}</p>
                )}
                {order.restaurant?.prepTimeMins && (
                  <p className="text-xs text-gray-500 mt-0.5">
                    Est. prep time: {order.restaurant.prepTimeMins} mins
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-2">
              Delivery Partner
            </p>
            {order.driver ? (
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center shrink-0">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-bold text-gray-900 text-sm">{order.driver.name}</p>
                  {order.driver.phone && (
                    <p className="text-xs text-gray-600 flex items-center gap-1 mt-0.5">
                      <Phone className="w-3.5 h-3.5 text-gray-400" />
                      <span>{order.driver.phone}</span>
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-gray-500">
                {order.status === 'CANCELLED'
                  ? 'No delivery partner assigned.'
                  : 'A delivery partner will be assigned once your order is ready for pickup.'}
              </p>
            )}
          </div>

          <div className="pt-4 border-t border-gray-100">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-1.5">
              Delivery Address
            </p>
            <p className="text-xs text-gray-700 flex items-start gap-1.5">
              <MapPin className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
              <span>
                <span className="font-semibold">{order.deliveryAddress?.label}:</span>{' '}
                {order.deliveryAddress?.street}, {order.deliveryAddress?.city} -{' '}
                {order.deliveryAddress?.pincode}
              </span>
            </p>
          </div>
        </section>

        {/* Receipt & Payment */}
        <section className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-400 mb-3">
              Order Summary
            </p>
            <ul className="space-y-2 text-sm border-b border-gray-100 pb-4">
              {order.items.map((item, idx) => (
                <li key={`${item.menuItem}-${idx}`} className="flex justify-between gap-2">
                  <span className="text-gray-700">
                    {item.quantity} × {item.name}
                  </span>
                  <span className="font-medium text-gray-900 tabular-nums">
                    ₹{item.price * item.quantity}
                  </span>
                </li>
              ))}
            </ul>

            <div className="py-3 space-y-1.5 text-xs text-gray-600 border-b border-gray-100">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>₹{order.subtotal}</span>
              </div>
              <div className="flex justify-between">
                <span>Delivery Fee</span>
                <span>{order.deliveryFee === 0 ? 'FREE' : `₹${order.deliveryFee}`}</span>
              </div>
              <div className="flex justify-between">
                <span>GST (5%)</span>
                <span>₹{order.tax}</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-gray-900 pt-1">
                <span>Total</span>
                <span>₹{order.total}</span>
              </div>
            </div>
          </div>

          <div className="pt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-gray-700">
              {order.paymentMethod === 'UPI_QR' ? (
                <QrCode className="w-4 h-4 text-orange-600" />
              ) : (
                <Banknote className="w-4 h-4 text-emerald-600" />
              )}
              <span>
                {order.paymentMethod === 'UPI_QR' ? 'UPI QR Code' : 'Cash on Delivery'}
              </span>
            </span>

            <span
              className={`px-2.5 py-0.5 rounded-full font-semibold ${
                order.paymentStatus === 'PAID'
                  ? 'bg-green-50 text-green-700'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              {order.paymentStatus}
            </span>
          </div>
          {order.upiTransactionRef && (
            <p className="text-[11px] text-gray-500 mt-1.5 font-mono">
              UTR: {order.upiTransactionRef}
            </p>
          )}
        </section>
      </div>

      {/* Customer Review Section */}
      {order.status === 'DELIVERED' && (
        <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
          {order.review ? (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <h2 className="text-sm font-bold text-gray-900">Your Review</h2>
                <span className="text-[11px] text-gray-400">
                  {new Date(order.review.createdAt).toLocaleDateString()}
                </span>
              </div>
              <div className="flex items-center gap-1 mb-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-4 h-4 ${
                      star <= order.review.rating
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-gray-200'
                    }`}
                  />
                ))}
                <span className="ml-1.5 text-xs font-semibold text-gray-700">
                  {order.review.rating}/5
                </span>
              </div>
              {order.review.comment ? (
                <p className="text-sm text-gray-600">{order.review.comment}</p>
              ) : (
                <p className="text-xs text-gray-400 italic">No written comment added.</p>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-gray-900">How was your meal?</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Share a rating and quick review for {order.restaurant?.name || 'this restaurant'}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowReviewModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 transition-colors cursor-pointer"
              >
                <Star className="w-4 h-4 fill-white" />
                <span>Rate &amp; Review Order</span>
              </button>
            </div>
          )}
        </section>
      )}

      {showReviewModal && (
        <ReviewModal
          order={order}
          onClose={() => setShowReviewModal(false)}
          onSuccess={({ review }) => {
            setOrder((prev) => ({
              ...prev,
              review: {
                _id: review._id,
                order: review.order,
                rating: review.rating,
                comment: review.comment,
                createdAt: review.createdAt,
              },
            }));
            setShowReviewModal(false);
          }}
        />
      )}
    </main>
  );
}
