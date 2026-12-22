import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import {
  AlertCircle,
  ClipboardList,
  Loader2,
  RefreshCw,
  Settings,
  Store,
  UtensilsCrossed,
} from 'lucide-react';
import { fetchMyRestaurants, fetchOrders, updateOrderStatus } from '../../api/api';
import { useFirebase } from '../../context/FirebaseContext';
import OrderCard from '../../components/restaurant/OrderCard';

const ACTIVE_STATUSES = ['PLACED', 'CONFIRMED', 'PREPARING', 'READY'];

export default function RestaurantDashboard() {
  const { db, isFirebaseReady, firebaseRestaurantIds, refreshFirebaseAuth } = useFirebase();
  const [restaurants, setRestaurants] = useState([]);
  const [orders, setOrders] = useState([]);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState('ALL');
  const [activeTab, setActiveTab] = useState('ACTIVE');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  const loadDashboard = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError(null);
    try {
      const [restData, ordersData] = await Promise.all([
        fetchMyRestaurants(),
        fetchOrders(),
      ]);
      setRestaurants(restData.restaurants || []);
      setOrders(ordersData.orders || []);
    } catch (err) {
      setError(err.message || 'Failed to load restaurant dashboard');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const restaurantIdsKey = useMemo(
    () => firebaseRestaurantIds.slice().sort().join(','),
    [firebaseRestaurantIds]
  );

  // If the partner added a restaurant since the last token mint, refresh Firebase claims
  useEffect(() => {
    if (!isFirebaseReady || restaurants.length === 0) return;
    const known = new Set(firebaseRestaurantIds);
    const hasMissing = restaurants.some((r) => !known.has(r._id));
    if (hasMissing) {
      refreshFirebaseAuth();
    }
  }, [isFirebaseReady, restaurants, firebaseRestaurantIds, refreshFirebaseAuth]);

  useEffect(() => {
    if (!db || !isFirebaseReady || firebaseRestaurantIds.length === 0) return undefined;

    const chunks = [];
    for (let i = 0; i < firebaseRestaurantIds.length; i += 30) {
      chunks.push(firebaseRestaurantIds.slice(i, i + 30));
    }

    const unsubscribers = chunks.map((chunk) => {
      let isFirstSnapshot = true;
      const restaurantOrdersQuery = query(
        collection(db, 'liveOrders'),
        where('restaurantId', 'in', chunk)
      );

      return onSnapshot(
        restaurantOrdersQuery,
        () => {
          if (isFirstSnapshot) {
            isFirstSnapshot = false;
            return;
          }
          loadDashboard({ silent: true });
        },
        (err) => {
          console.warn('Firestore restaurant orders listener error:', err.message);
        }
      );
    });

    return () => {
      unsubscribers.forEach((unsub) => unsub());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, isFirebaseReady, restaurantIdsKey, loadDashboard]);

  useEffect(() => {
    if (isFirebaseReady) return undefined;
    const timer = setInterval(() => {
      loadDashboard({ silent: true });
    }, 30000);
    return () => clearInterval(timer);
  }, [isFirebaseReady, loadDashboard]);

  const handleStatusUpdate = async (orderId, nextStatus) => {
    setActionError(null);
    setUpdatingOrderId(orderId);
    try {
      const data = await updateOrderStatus(orderId, nextStatus);
      setOrders((prev) =>
        prev.map((o) => (o._id === orderId ? data.order : o))
      );
    } catch (err) {
      setActionError(err.message || 'Failed to update order status');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const scopedOrders = useMemo(() => {
    if (selectedRestaurantId === 'ALL') return orders;
    return orders.filter((o) => o.restaurant?._id === selectedRestaurantId);
  }, [orders, selectedRestaurantId]);

  const activeOrders = useMemo(
    () => scopedOrders.filter((o) => ACTIVE_STATUSES.includes(o.status)),
    [scopedOrders]
  );

  const pastOrders = useMemo(
    () => scopedOrders.filter((o) => !ACTIVE_STATUSES.includes(o.status)),
    [scopedOrders]
  );

  const displayedOrders = activeTab === 'ACTIVE' ? activeOrders : pastOrders;

  const stats = useMemo(() => {
    const placedCount = scopedOrders.filter((o) => o.status === 'PLACED').length;
    const kitchenCount = scopedOrders.filter((o) =>
      ['CONFIRMED', 'PREPARING'].includes(o.status)
    ).length;
    const readyCount = scopedOrders.filter((o) => o.status === 'READY').length;
    const deliveredCount = scopedOrders.filter((o) => o.status === 'DELIVERED').length;
    return { placedCount, kitchenCount, readyCount, deliveredCount };
  }, [scopedOrders]);

  if (loading) {
    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-16 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-orange-600 mx-auto" />
        <p className="text-sm text-gray-500 mt-2">Loading partner dashboard...</p>
      </main>
    );
  }

  if (restaurants.length === 0) {
    return (
      <main className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm">
          <Store className="w-12 h-12 text-orange-500 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-gray-900">Welcome to Foodsy Partner</h1>
          <p className="text-sm text-gray-500 mt-1.5">
            Set up your restaurant profile to start adding dishes and receiving orders.
          </p>
          <Link
            to="/restaurant/settings"
            className="inline-block mt-5 px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors"
          >
            Create Restaurant Profile
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Restaurant Dashboard</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Accept incoming orders and update kitchen preparation status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            onClick={() => loadDashboard({ silent: true })}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            to="/restaurant/menu"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
          >
            <UtensilsCrossed className="w-3.5 h-3.5" />
            <span>Manage Menu</span>
          </Link>
          <Link
            to="/restaurant/settings"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Settings</span>
          </Link>
        </div>
      </div>

      {/* Restaurant Status Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
        {restaurants.map((rest) => (
          <div
            key={rest._id}
            className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="font-semibold text-sm text-gray-900 truncate">{rest.name}</p>
              <p className="text-xs text-gray-500 mt-0.5">
                {rest.isApproved ? 'Approved' : 'Pending Approval'}
              </p>
            </div>
            <span
              className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                rest.isOpen
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-red-50 text-red-700 border-red-200'
              }`}
            >
              {rest.isOpen ? 'Open' : 'Closed'}
            </span>
          </div>
        ))}
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        <div className="bg-white border border-gray-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-gray-500">New Requests</p>
          <p className="text-2xl font-bold text-blue-600 mt-1">{stats.placedCount}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-gray-500">In Kitchen</p>
          <p className="text-2xl font-bold text-amber-600 mt-1">{stats.kitchenCount}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-gray-500">Ready for Pickup</p>
          <p className="text-2xl font-bold text-purple-600 mt-1">{stats.readyCount}</p>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4">
          <p className="text-xs font-medium text-gray-500">Delivered</p>
          <p className="text-2xl font-bold text-green-600 mt-1">{stats.deliveredCount}</p>
        </div>
      </div>

      {(error || actionError) && (
        <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{actionError || error}</span>
        </div>
      )}

      {/* Tabs & Restaurant Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab('ACTIVE')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'ACTIVE'
                ? 'bg-orange-600 text-white'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Active Orders ({activeOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('PAST')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'PAST'
                ? 'bg-orange-600 text-white'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Past Orders ({pastOrders.length})
          </button>
        </div>

        {restaurants.length > 1 && (
          <select
            value={selectedRestaurantId}
            onChange={(e) => setSelectedRestaurantId(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-orange-400"
          >
            <option value="ALL">All Restaurants</option>
            {restaurants.map((rest) => (
              <option key={rest._id} value={rest._id}>
                {rest.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {displayedOrders.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
          <ClipboardList className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-gray-900">
            {activeTab === 'ACTIVE' ? 'No active orders right now' : 'No past orders yet'}
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            {activeTab === 'ACTIVE'
              ? 'New incoming customer orders will appear here automatically.'
              : 'Completed and cancelled orders will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {displayedOrders.map((order) => (
            <OrderCard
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
