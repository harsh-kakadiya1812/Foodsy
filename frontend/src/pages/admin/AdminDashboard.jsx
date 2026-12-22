import { useCallback, useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  IndianRupee,
  Loader2,
  Mail,
  MapPin,
  Phone,
  QrCode,
  Receipt,
  RefreshCw,
  Search,
  ShieldCheck,
  Star,
  Store,
  User as UserIcon,
  Users,
  XCircle,
} from 'lucide-react';
import {
  approveRestaurant,
  fetchAdminOrders,
  fetchAdminRestaurants,
  fetchAdminStats,
} from '../../api/api';
import { useFirebase } from '../../context/FirebaseContext';
import StatusBadge from '../../components/common/StatusBadge';

const RESTAURANT_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending Approval' },
  { key: 'approved', label: 'Approved' },
];

const ORDER_STATUS_OPTIONS = [
  'all',
  'PENDING_PAYMENT',
  'PLACED',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'PICKED_UP',
  'DELIVERED',
  'CANCELLED',
];

export default function AdminDashboard() {
  const { db, isFirebaseReady } = useFirebase();
  const [activeTab, setActiveTab] = useState('restaurants');

  const [stats, setStats] = useState(null);
  const [restaurants, setRestaurants] = useState([]);
  const [orders, setOrders] = useState([]);

  const [restaurantFilter, setRestaurantFilter] = useState('all');
  const [restaurantSearch, setRestaurantSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [listLoading, setListLoading] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [error, setError] = useState(null);

  const loadStats = useCallback(async () => {
    const data = await fetchAdminStats();
    setStats(data.stats);
  }, []);

  const loadRestaurants = useCallback(async () => {
    const data = await fetchAdminRestaurants({
      status: restaurantFilter,
      search: restaurantSearch.trim(),
    });
    setRestaurants(data.restaurants || []);
  }, [restaurantFilter, restaurantSearch]);

  const loadOrders = useCallback(async () => {
    const data = await fetchAdminOrders({
      status: orderStatusFilter,
    });
    setOrders(data.orders || []);
  }, [orderStatusFilter]);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await Promise.all([loadStats(), loadRestaurants(), loadOrders()]);
    } catch (err) {
      setError(err.message || 'Failed to load admin dashboard');
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (loading) return;
    let active = true;
    const timer = setTimeout(async () => {
      setListLoading(true);
      setError(null);
      try {
        const data = await fetchAdminRestaurants({
          status: restaurantFilter,
          search: restaurantSearch.trim(),
        });
        if (active) setRestaurants(data.restaurants || []);
      } catch (err) {
        if (active) setError(err.message || 'Failed to filter restaurants');
      } finally {
        if (active) setListLoading(false);
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [restaurantFilter, restaurantSearch, loading]);

  useEffect(() => {
    if (loading) return;
    let active = true;
    (async () => {
      setListLoading(true);
      setError(null);
      try {
        const data = await fetchAdminOrders({ status: orderStatusFilter });
        if (active) setOrders(data.orders || []);
      } catch (err) {
        if (active) setError(err.message || 'Failed to filter orders');
      } finally {
        if (active) setListLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [orderStatusFilter, loading]);

  useEffect(() => {
    if (!db || !isFirebaseReady) return undefined;

    let isFirstSnapshot = true;
    const unsubscribe = onSnapshot(
      collection(db, 'liveOrders'),
      () => {
        if (isFirstSnapshot) {
          isFirstSnapshot = false;
          return;
        }
        Promise.all([loadStats(), loadOrders()]).catch(() => {});
      },
      (err) => {
        console.warn('Firestore admin orders listener error:', err.message);
      }
    );

    return () => unsubscribe();
  }, [db, isFirebaseReady, loadStats, loadOrders]);

  const handleRefreshAll = async () => {
    setRefreshing(true);
    setError(null);
    try {
      await Promise.all([loadStats(), loadRestaurants(), loadOrders()]);
    } catch (err) {
      setError(err.message || 'Failed to refresh dashboard');
    } finally {
      setRefreshing(false);
    }
  };

  const handleApprovalToggle = async (restaurant, nextApproved) => {
    setTogglingId(restaurant._id);
    setError(null);
    try {
      const data = await approveRestaurant(restaurant._id, nextApproved);
      setRestaurants((prev) => {
        if (restaurantFilter === 'pending' && nextApproved) {
          return prev.filter((r) => r._id !== restaurant._id);
        }
        if (restaurantFilter === 'approved' && !nextApproved) {
          return prev.filter((r) => r._id !== restaurant._id);
        }
        return prev.map((r) => (r._id === restaurant._id ? data.restaurant : r));
      });
      await loadStats();
    } catch (err) {
      setError(err.message || 'Failed to update restaurant approval status');
    } finally {
      setTogglingId(null);
    }
  };

  if (loading) {
    return (
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-24 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-orange-600 mx-auto" />
        <p className="text-sm text-gray-500 mt-3 font-medium">Loading admin dashboard...</p>
      </main>
    );
  }

  const pendingCount = stats?.restaurants?.pending || 0;

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-orange-600" />
            <h1 className="text-2xl font-bold text-gray-900">Admin Dashboard</h1>
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            Approve or suspend restaurants and monitor platform orders &amp; metrics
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
            onClick={handleRefreshAll}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-6 p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-center gap-2 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards */}
      {stats && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Platform Revenue
              </p>
              <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <IndianRupee className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-gray-900 mt-3">
              ₹{stats.revenue.toLocaleString('en-IN')}
            </p>
            <p className="text-xs text-gray-500 mt-1">Paid, non-cancelled orders</p>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Restaurants
              </p>
              <span className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
                <Store className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-gray-900 mt-3">{stats.restaurants.total}</p>
            <p className="text-xs text-gray-500 mt-1 flex items-center gap-2">
              <span className="text-emerald-700 font-medium">
                {stats.restaurants.approved} approved
              </span>
              <span>•</span>
              <span
                className={
                  pendingCount > 0 ? 'text-amber-700 font-semibold' : 'text-gray-500'
                }
              >
                {pendingCount} pending
              </span>
            </p>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Total Orders
              </p>
              <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                <Receipt className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-gray-900 mt-3">{stats.orders.total}</p>
            <p className="text-xs text-gray-500 mt-1">
              {stats.orders.active} active • {stats.orders.delivered} delivered •{' '}
              {stats.orders.cancelled} cancelled
            </p>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Users
              </p>
              <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </span>
            </div>
            <p className="text-2xl font-bold text-gray-900 mt-3">{stats.users.total}</p>
            <p className="text-xs text-gray-500 mt-1">
              {stats.users.CUSTOMER} customers • {stats.users.RESTAURANT} partners •{' '}
              {stats.users.DRIVER} drivers
            </p>
          </div>
        </section>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-gray-200 mb-6">
        <button
          type="button"
          onClick={() => setActiveTab('restaurants')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-2 ${
            activeTab === 'restaurants'
              ? 'border-orange-600 text-orange-600'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <Store className="w-4 h-4" />
          <span>Restaurants</span>
          {pendingCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
              {pendingCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-2 ${
            activeTab === 'orders'
              ? 'border-orange-600 text-orange-600'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          <Receipt className="w-4 h-4" />
          <span>Platform Orders</span>
          <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-700 text-xs font-semibold">
            {stats?.orders?.total ?? orders.length}
          </span>
        </button>
      </div>

      {/* Restaurants Tab */}
      {activeTab === 'restaurants' && (
        <section>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2">
              {RESTAURANT_FILTERS.map((filter) => {
                const active = restaurantFilter === filter.key;
                return (
                  <button
                    key={filter.key}
                    type="button"
                    onClick={() => setRestaurantFilter(filter.key)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-gray-900 text-white border-gray-900'
                        : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>

            <div className="relative min-w-[220px] flex-1 sm:flex-none sm:w-72">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={restaurantSearch}
                onChange={(e) => setRestaurantSearch(e.target.value)}
                placeholder="Search restaurants, cuisine..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-gray-200 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
          </div>

          {listLoading ? (
            <div className="py-16 text-center text-gray-500">
              <Loader2 className="w-6 h-6 animate-spin text-orange-500 mx-auto mb-2" />
              <p className="text-xs font-medium">Updating restaurant list...</p>
            </div>
          ) : restaurants.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center shadow-sm">
              <Store className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <h2 className="text-base font-bold text-gray-900">No restaurants found</h2>
              <p className="text-sm text-gray-500 mt-1">
                Try changing the status filter or search query.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {restaurants.map((restaurant) => {
                const isToggling = togglingId === restaurant._id;
                return (
                  <article
                    key={restaurant._id}
                    className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm flex flex-col md:flex-row gap-5"
                  >
                    <div className="w-full md:w-36 h-36 md:h-28 rounded-xl overflow-hidden bg-gray-100 shrink-0">
                      {restaurant.image ? (
                        <img
                          src={restaurant.image}
                          alt={restaurant.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-orange-50 text-orange-400">
                          <Store className="w-8 h-8" />
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-base font-bold text-gray-900">
                              {restaurant.name}
                            </h2>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                restaurant.isApproved
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {restaurant.isApproved ? 'Approved' : 'Pending Approval'}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                restaurant.isOpen
                                  ? 'bg-green-50 text-green-700'
                                  : 'bg-gray-100 text-gray-600'
                              }`}
                            >
                              {restaurant.isOpen ? 'Open' : 'Closed'}
                            </span>
                          </div>

                          {restaurant.cuisines?.length > 0 && (
                            <p className="text-xs text-gray-500 mt-1">
                              {restaurant.cuisines.join(' • ')}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {restaurant.isApproved ? (
                            <button
                              type="button"
                              onClick={() => handleApprovalToggle(restaurant, false)}
                              disabled={isToggling}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100 disabled:opacity-60 transition-colors cursor-pointer"
                            >
                              {isToggling ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <XCircle className="w-3.5 h-3.5" />
                              )}
                              <span>Suspend</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleApprovalToggle(restaurant, true)}
                              disabled={isToggling}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60 transition-colors cursor-pointer"
                            >
                              {isToggling ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              <span>Approve</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 pt-3 border-t border-gray-100 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-gray-600">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-gray-400" />
                          {restaurant.address}
                        </span>

                        <span className="inline-flex items-center gap-1 font-medium text-green-700">
                          <Star className="w-3.5 h-3.5 fill-green-600 text-green-600" />
                          {restaurant.avgRating > 0 ? restaurant.avgRating.toFixed(1) : 'New'} (
                          {restaurant.totalReviews || 0})
                        </span>

                        {restaurant.upiId ? (
                          <span className="inline-flex items-center gap-1 font-mono text-gray-700">
                            <QrCode className="w-3.5 h-3.5 text-orange-500" />
                            {restaurant.upiId}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                            <QrCode className="w-3.5 h-3.5 text-amber-500" />
                            No UPI ID
                          </span>
                        )}

                        {restaurant.owner && (
                          <>
                            <span className="inline-flex items-center gap-1">
                              <UserIcon className="w-3.5 h-3.5 text-gray-400" />
                              {restaurant.owner.name}
                            </span>
                            {restaurant.owner.email && (
                              <span className="inline-flex items-center gap-1">
                                <Mail className="w-3.5 h-3.5 text-gray-400" />
                                {restaurant.owner.email}
                              </span>
                            )}
                            {restaurant.owner.phone && (
                              <span className="inline-flex items-center gap-1">
                                <Phone className="w-3.5 h-3.5 text-gray-400" />
                                {restaurant.owner.phone}
                              </span>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Platform Orders Tab */}
      {activeTab === 'orders' && (
        <section>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="text-sm font-bold text-gray-800">
              Showing {orders.length} {orders.length === 1 ? 'order' : 'orders'}
            </h2>

            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              aria-label="Filter orders by status"
              className="px-3.5 py-2 rounded-xl bg-white border border-gray-200 text-xs font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-orange-400"
            >
              {ORDER_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status === 'all' ? 'All Statuses' : status.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>

          {listLoading ? (
            <div className="py-16 text-center text-gray-500">
              <Loader2 className="w-6 h-6 animate-spin text-orange-500 mx-auto mb-2" />
              <p className="text-xs font-medium">Loading platform orders...</p>
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center shadow-sm">
              <Receipt className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <h2 className="text-base font-bold text-gray-900">No orders found</h2>
              <p className="text-sm text-gray-500 mt-1">
                No platform orders match the selected status filter.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                      <th className="py-3 px-4">Order</th>
                      <th className="py-3 px-4">Restaurant</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Driver</th>
                      <th className="py-3 px-4">Payment</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs">
                    {orders.map((order) => (
                      <tr key={order._id} className="hover:bg-gray-50/70 transition-colors">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <p className="font-mono font-semibold text-gray-900">
                            #{order._id.slice(-6).toUpperCase()}
                          </p>
                          <p className="text-[11px] text-gray-400 flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3" />
                            {new Date(order.createdAt).toLocaleString()}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-gray-900">
                            {order.restaurant?.name || '—'}
                          </p>
                          <p className="text-[11px] text-gray-500">
                            {order.items?.reduce((sum, item) => sum + item.quantity, 0) || 0} items
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-gray-900">
                            {order.customer?.name || '—'}
                          </p>
                          {order.customer?.phone && (
                            <p className="text-[11px] text-gray-500">{order.customer.phone}</p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-gray-700">
                          {order.driver ? (
                            <span>{order.driver.name}</span>
                          ) : (
                            <span className="text-gray-400 italic">Unassigned</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-full font-semibold ${
                              order.paymentStatus === 'PAID'
                                ? 'bg-green-50 text-green-700'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            {order.paymentMethod === 'UPI_QR' ? 'UPI' : 'COD'} •{' '}
                            {order.paymentStatus}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <StatusBadge status={order.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-gray-900 tabular-nums whitespace-nowrap">
                          ₹{order.total}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}
    </main>
  );
}
