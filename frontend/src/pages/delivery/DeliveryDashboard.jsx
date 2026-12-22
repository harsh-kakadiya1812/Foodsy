import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { AlertCircle, CheckCircle2, Loader2, Package, RefreshCw, Truck } from 'lucide-react';
import { fetchOrders, updateOrderStatus } from '../../api/api';
import { useAuth } from '../../context/AuthContext';
import { useFirebase } from '../../context/FirebaseContext';
import DeliveryJobCard from '../../components/delivery/DeliveryJobCard';

export default function DeliveryDashboard() {
  const { user } = useAuth();
  const { db, isFirebaseReady } = useFirebase();
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('AVAILABLE');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  const loadOrders = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError(null);
    try {
      const data = await fetchOrders();
      setOrders(data.orders || []);
    } catch (err) {
      setError(err.message || 'Failed to load delivery jobs');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (!db || !isFirebaseReady || !user?._id) return undefined;

    let firstReadySnapshot = true;
    const readyJobsQuery = query(
      collection(db, 'liveOrders'),
      where('status', '==', 'READY'),
      where('driverId', '==', null)
    );
    const unsubReady = onSnapshot(
      readyJobsQuery,
      () => {
        if (firstReadySnapshot) {
          firstReadySnapshot = false;
          return;
        }
        loadOrders({ silent: true });
      },
      (err) => {
        console.warn('Firestore ready jobs listener error:', err.message);
      }
    );

    let firstAssignedSnapshot = true;
    const assignedJobsQuery = query(
      collection(db, 'liveOrders'),
      where('driverId', '==', user._id)
    );
    const unsubAssigned = onSnapshot(
      assignedJobsQuery,
      () => {
        if (firstAssignedSnapshot) {
          firstAssignedSnapshot = false;
          return;
        }
        loadOrders({ silent: true });
      },
      (err) => {
        console.warn('Firestore assigned jobs listener error:', err.message);
      }
    );

    return () => {
      unsubReady();
      unsubAssigned();
    };
  }, [db, isFirebaseReady, user?._id, loadOrders]);

  useEffect(() => {
    if (isFirebaseReady) return undefined;
    const timer = setInterval(() => {
      loadOrders({ silent: true });
    }, 30000);
    return () => clearInterval(timer);
  }, [isFirebaseReady, loadOrders]);

  const handleStatusUpdate = async (orderId, nextStatus) => {
    setActionError(null);
    setUpdatingOrderId(orderId);
    try {
      const data = await updateOrderStatus(orderId, nextStatus);
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? data.order : o))
      );
      if (nextStatus === 'PICKED_UP') {
        setActiveTab('ACTIVE');
      } else if (nextStatus === 'DELIVERED') {
        setActiveTab('COMPLETED');
      }
    } catch (err) {
      setActionError(err.message || 'Failed to update delivery status');
      loadOrders({ silent: true });
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const availableOrders = useMemo(
    () => orders.filter((o) => o.status === 'READY' && !o.driver),
    [orders]
  );

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status === 'PICKED_UP'),
    [orders]
  );

  const completedOrders = useMemo(
    () => orders.filter((o) => o.status === 'DELIVERED'),
    [orders]
  );

  const displayedOrders =
    activeTab === 'AVAILABLE'
      ? availableOrders
      : activeTab === 'ACTIVE'
      ? activeOrders
      : completedOrders;

  if (loading) {
    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-16 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-orange-600 mx-auto" />
        <p className="text-sm text-gray-500 mt-2">Loading delivery jobs...</p>
      </main>
    );
  }

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Delivery Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Claim ready restaurant pickups and complete customer deliveries.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border ${
              isFirebaseReady
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isFirebaseReady ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            {isFirebaseReady ? 'Live' : 'Fallback'}
          </span>
          <button
            type="button"
            onClick={() => loadOrders({ silent: true })}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <div className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500">Available Pickups</p>
            <p className="text-2xl font-bold text-orange-600 mt-1">{availableOrders.length}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
            <Package className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500">Out for Delivery</p>
            <p className="text-2xl font-bold text-cyan-600 mt-1">{activeOrders.length}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center">
            <Truck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500">Completed</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">{completedOrders.length}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>
      </div>

      {(error || actionError) && (
        <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError || error}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="inline-flex flex-wrap rounded-xl border border-gray-200 bg-white p-1 mb-5">
        <button
          type="button"
          onClick={() => setActiveTab('AVAILABLE')}
          className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'AVAILABLE'
              ? 'bg-orange-600 text-white'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Available Pickups ({availableOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('ACTIVE')}
          className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'ACTIVE'
              ? 'bg-orange-600 text-white'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          My Active ({activeOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('COMPLETED')}
          className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === 'COMPLETED'
              ? 'bg-orange-600 text-white'
              : 'text-gray-600 hover:text-gray-900'
          }`}
        >
          Completed ({completedOrders.length})
        </button>
      </div>

      {displayedOrders.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
          <Truck className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-gray-900">
            {activeTab === 'AVAILABLE'
              ? 'No orders ready for pickup'
              : activeTab === 'ACTIVE'
              ? 'No active deliveries'
              : 'No completed deliveries yet'}
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            {activeTab === 'AVAILABLE'
              ? 'New orders marked READY by restaurants will appear here automatically.'
              : activeTab === 'ACTIVE'
              ? 'Claim an available pickup to start delivering.'
              : 'Your delivered orders will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {displayedOrders.map((order) => (
            <DeliveryJobCard
              key={order._id}
              order={order}
              onStatusUpdate={handleStatusUpdate}
              updatingOrderId={updatingOrderId}
            />
          ))}
        </div>
      )}
    </main>
  );
}
