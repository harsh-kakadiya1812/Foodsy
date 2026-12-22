import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import {
  Banknote,
  Clock,
  Loader2,
  MapPin,
  QrCode,
  Receipt,
  RefreshCw,
  Star,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { fetchOrderById, fetchOrders, updateOrderPayment, updateOrderStatus } from '../../api/api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useFirebase } from '../../context/FirebaseContext';
import UpiPaymentPanel from '../../components/customer/UpiPaymentPanel';
import ReviewModal from '../../components/customer/ReviewModal';

const STATUS_BADGE_STYLES = {
  PENDING_PAYMENT: 'bg-amber-50 text-amber-700',
  PLACED: 'bg-blue-50 text-blue-700',
  CONFIRMED: 'bg-indigo-50 text-indigo-700',
  PREPARING: 'bg-amber-50 text-amber-700',
  READY: 'bg-purple-50 text-purple-700',
  PICKED_UP: 'bg-cyan-50 text-cyan-700',
  DELIVERED: 'bg-green-50 text-green-700',
  CANCELLED: 'bg-red-50 text-red-700',
};

const COD_CANCEL_WINDOW_MS = 5 * 60 * 1000;

function formatRemainingTime(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export default function OrdersPage() {
  const { user } = useAuth();
  const { db, isFirebaseReady } = useFirebase();
  const { restaurant: cartRestaurant, clearCart } = useCart();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [payingOrder, setPayingOrder] = useState(null);
  const [payingUpiUri, setPayingUpiUri] = useState('');
  const [payingPayee, setPayingPayee] = useState(null);
  const [loadingPaymentId, setLoadingPaymentId] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [switchingCodId, setSwitchingCodId] = useState(null);
  const [switchingUpiId, setSwitchingUpiId] = useState(null);
  const [payModalError, setPayModalError] = useState(null);
  const [reviewingOrder, setReviewingOrder] = useState(null);
  const [now, setNow] = useState(() => Date.now());

  const hasActiveCodCancelWindow = orders.some(
    (o) =>
      o.status === 'PLACED' &&
      o.paymentMethod === 'COD' &&
      now - new Date(o.createdAt).getTime() < COD_CANCEL_WINDOW_MS
  );

  useEffect(() => {
    if (!hasActiveCodCancelWindow) return undefined;
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [hasActiveCodCancelWindow]);

  const handleCancelOrder = async (orderId) => {
    setPayModalError(null);
    setCancellingId(orderId);
    try {
      const data = await updateOrderStatus(orderId, 'CANCELLED');
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? data.order : o))
      );
    } catch (err) {
      setPayModalError(err.message || 'Failed to cancel order');
    } finally {
      setCancellingId(null);
    }
  };

  const handleOpenPayModal = async (order) => {
    setPayModalError(null);
    setLoadingPaymentId(order._id);
    try {
      const data = await fetchOrderById(order._id);
      setPayingOrder(data.order);
      setPayingUpiUri(data.upiUri || '');
      setPayingPayee(data.payee || null);
    } catch (err) {
      setPayModalError(err.message || 'Failed to load UPI payment details');
    } finally {
      setLoadingPaymentId(null);
    }
  };

  const handlePaymentSuccess = (updatedOrder) => {
    setOrders((prev) =>
      prev.map((o) => (o._id === updatedOrder._id ? updatedOrder : o))
    );
    if (cartRestaurant?._id && cartRestaurant._id === updatedOrder.restaurant?._id) {
      clearCart();
    }
    setPayingOrder(null);
    setPayingUpiUri('');
    setPayingPayee(null);
  };

  const handleSwitchToCod = async (orderId) => {
    setPayModalError(null);
    setSwitchingCodId(orderId);
    try {
      const data = await updateOrderPayment(orderId, { paymentMethod: 'COD' });
      handlePaymentSuccess(data.order);
    } catch (err) {
      setPayModalError(err.message || 'Failed to switch order to COD');
    } finally {
      setSwitchingCodId(null);
    }
  };

  const handleSwitchToUpi = async (orderId) => {
    setPayModalError(null);
    setSwitchingUpiId(orderId);
    try {
      const data = await updateOrderPayment(orderId, { paymentMethod: 'UPI_QR' });
      setOrders((prev) =>
        prev.map((o) => (o._id === data.order._id ? data.order : o))
      );
      setPayingOrder(data.order);
      setPayingUpiUri(data.upiUri || '');
      setPayingPayee(data.payee || null);
    } catch (err) {
      setPayModalError(err.message || 'Failed to switch order to UPI');
    } finally {
      setSwitchingUpiId(null);
    }
  };

  const handleReviewSuccess = ({ review }) => {
    setOrders((prev) =>
      prev.map((o) =>
        o._id === reviewingOrder?._id
          ? {
              ...o,
              review: {
                _id: review._id,
                order: review.order,
                rating: review.rating,
                comment: review.comment,
                createdAt: review.createdAt,
              },
            }
          : o
      )
    );
    setReviewingOrder(null);
  };

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchOrders();
      setOrders(data.orders || []);
    } catch (err) {
      setError(err.message || 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (!db || !isFirebaseReady || !user?._id) return undefined;

    let isFirstSnapshot = true;
    const customerOrdersQuery = query(
      collection(db, 'liveOrders'),
      where('customerId', '==', user._id)
    );

    const unsubscribe = onSnapshot(
      customerOrdersQuery,
      () => {
        if (isFirstSnapshot) {
          isFirstSnapshot = false;
          return;
        }
        loadOrders();
      },
      (err) => {
        console.warn('Firestore customer orders listener error:', err.message);
      }
    );

    return () => unsubscribe();
  }, [db, isFirebaseReady, user?._id, loadOrders]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-gray-500">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500 mb-3" />
        <p className="text-sm font-medium">Loading your orders...</p>
      </div>
    );
  }

  if (error) {
    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center shadow-sm">
          <p className="text-sm font-semibold text-red-600">{error}</p>
          <button
            type="button"
            onClick={loadOrders}
            className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Try Again
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Orders</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            View your active and past food orders
          </p>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {payModalError && (
        <div className="mb-4 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
          {payModalError}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center shadow-sm">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-orange-50 text-orange-500 mb-4">
            <Receipt className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-gray-900">No orders yet</h2>
          <p className="text-sm text-gray-500 mt-1">
            When you place an order, it will appear here.
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 mt-5 px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors"
          >
            <UtensilsCrossed className="w-4 h-4" />
            Browse Restaurants
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const badgeStyle =
              STATUS_BADGE_STYLES[order.status] || 'bg-gray-100 text-gray-700';

            return (
              <article
                key={order._id}
                className="bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-gray-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-gray-900">
                        {order.restaurant?.name || 'Restaurant'}
                      </h2>
                      <span className="text-xs font-mono text-gray-400">
                        #{order._id.slice(-6).toUpperCase()}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold ${badgeStyle}`}
                    >
                      {order.status}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                        order.paymentStatus === 'PAID'
                          ? 'bg-green-50 text-green-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {order.paymentMethod === 'UPI_QR' ? 'UPI' : 'COD'} •{' '}
                      {order.paymentStatus}
                    </span>
                  </div>
                </div>

                <ul className="py-3 space-y-1.5 text-sm text-gray-700">
                  {order.items.map((item, idx) => (
                    <li
                      key={`${item.menuItem}-${idx}`}
                      className="flex items-center justify-between gap-2"
                    >
                      <span>
                        {item.quantity} × {item.name}
                      </span>
                      <span className="font-medium text-gray-900">
                        ₹{item.price * item.quantity}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-500">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-gray-400" />
                    {order.deliveryAddress?.label}: {order.deliveryAddress?.street},{' '}
                    {order.deliveryAddress?.city} - {order.deliveryAddress?.pincode}
                  </span>

                  <div className="flex flex-wrap items-center gap-3">
                    {(() => {
                      const isPendingUpi = order.status === 'PENDING_PAYMENT';
                      const codRemainingMs =
                        order.status === 'PLACED' && order.paymentMethod === 'COD'
                          ? COD_CANCEL_WINDOW_MS - (now - new Date(order.createdAt).getTime())
                          : 0;
                      const canCancel = isPendingUpi || codRemainingMs > 0;

                      if (!canCancel) return null;

                      return (
                        <button
                          type="button"
                          onClick={() => handleCancelOrder(order._id)}
                          disabled={cancellingId === order._id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 text-red-600 bg-red-50/50 text-xs font-semibold hover:bg-red-50 disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          {cancellingId === order._id && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          )}
                          <span>
                            {isPendingUpi
                              ? 'Cancel Order'
                              : `Cancel Order (${formatRemainingTime(codRemainingMs)})`}
                          </span>
                        </button>
                      );
                    })()}
                    {order.paymentMethod === 'COD' &&
                      order.paymentStatus === 'PENDING' &&
                      order.status === 'PLACED' && (
                        <button
                          type="button"
                          onClick={() => handleSwitchToUpi(order._id)}
                          disabled={switchingUpiId === order._id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-orange-500 text-orange-600 bg-orange-50 text-xs font-semibold hover:bg-orange-100 disabled:opacity-60 transition-colors cursor-pointer"
                        >
                          {switchingUpiId === order._id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <QrCode className="w-3.5 h-3.5" />
                          )}
                          <span>Switch to UPI</span>
                        </button>
                      )}
                    {order.paymentMethod === 'UPI_QR' &&
                      order.paymentStatus === 'PENDING' &&
                      order.status === 'PENDING_PAYMENT' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSwitchToCod(order._id)}
                            disabled={switchingCodId === order._id}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-green-600 text-green-700 bg-green-50 text-xs font-semibold hover:bg-green-100 disabled:opacity-60 transition-colors cursor-pointer"
                          >
                            {switchingCodId === order._id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Banknote className="w-3.5 h-3.5" />
                            )}
                            <span>Switch to COD</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenPayModal(order)}
                            disabled={loadingPaymentId === order._id}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 disabled:opacity-60 transition-colors cursor-pointer"
                          >
                            {loadingPaymentId === order._id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <QrCode className="w-3.5 h-3.5" />
                            )}
                            <span>Complete UPI Payment</span>
                          </button>
                        </>
                      )}
                    {order.status === 'DELIVERED' &&
                      (order.review ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span>Rated {order.review.rating}/5</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setReviewingOrder(order)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-400 bg-amber-50 text-amber-800 text-xs font-semibold hover:bg-amber-100 transition-colors cursor-pointer"
                        >
                          <Star className="w-3.5 h-3.5 text-amber-500" />
                          <span>Rate &amp; Review</span>
                        </button>
                      ))}
                    <Link
                      to={`/orders/${order._id}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-gray-700 text-xs font-semibold hover:border-orange-400 hover:text-orange-600 transition-colors"
                    >
                      <span>Track Order</span>
                    </Link>
                    <span className="text-sm font-bold text-gray-900">
                      Total: ₹{order.total}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {payingOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-lg bg-white rounded-2xl p-6 sm:p-8 shadow-xl border border-gray-200 max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                setPayingOrder(null);
                setPayingUpiUri('');
                setPayingPayee(null);
              }}
              aria-label="Close payment modal"
              className="absolute top-4 right-4 p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <UpiPaymentPanel
              order={payingOrder}
              upiUri={payingUpiUri}
              upiPayee={payingPayee}
              onSuccess={handlePaymentSuccess}
              footer={
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleSwitchToCod(payingOrder._id)}
                    disabled={switchingCodId === payingOrder._id}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-green-600 text-green-700 bg-green-50 text-xs font-semibold hover:bg-green-100 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    {switchingCodId === payingOrder._id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Banknote className="w-3.5 h-3.5" />
                    )}
                    <span>Switch to Cash on Delivery (COD)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPayingOrder(null);
                      setPayingUpiUri('');
                      setPayingPayee(null);
                    }}
                    className="text-xs font-medium text-gray-500 hover:text-gray-800 cursor-pointer"
                  >
                    Close
                  </button>
                </div>
              }
            />
          </div>
        </div>
      )}

      {reviewingOrder && (
        <ReviewModal
          order={reviewingOrder}
          onClose={() => setReviewingOrder(null)}
          onSuccess={handleReviewSuccess}
        />
      )}
    </main>
  );
}
