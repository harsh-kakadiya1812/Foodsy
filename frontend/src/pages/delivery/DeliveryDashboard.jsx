import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import {
  AlertCircle,
  Bell,
  BellRing,
  CheckCircle2,
  Crosshair,
  Loader2,
  MapPin,
  Package,
  Power,
  RefreshCw,
  RotateCcw,
  Truck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { fetchOrders, updateOrderStatus } from '../../api/api';
import { useAuth } from '../../context/AuthContext';
import { useFirebase } from '../../context/FirebaseContext';
import DeliveryJobCard from '../../components/delivery/DeliveryJobCard';
import LocationPicker from '../../components/common/LocationPicker';
import {
  getCurrentPosition,
  haversineDistanceKm,
  toLeafletPos,
} from '../../utils/geo';
import {
  playNewOrderChime,
  requestNotificationPermission,
  showOrderNotification,
  unlockAudio,
} from '../../utils/alerts';

const PREFS_KEY = 'foodsy_driver_prefs';

const RANGE_OPTIONS = [
  { value: '3', label: '3 km' },
  { value: '5', label: '5 km' },
  { value: '10', label: '10 km' },
  { value: 'ALL', label: 'All' },
];

const WAVE_1_RADIUS_KM = 3;
const WAVE_2_RADIUS_KM = 6;
const WAVE_1_SECONDS = 30;
const WAVE_2_SECONDS = 60;

function loadDriverPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveDriverPrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

function toMs(timestamp) {
  if (!timestamp) return null;
  if (typeof timestamp === 'number') return timestamp;
  if (typeof timestamp.toMillis === 'function') return timestamp.toMillis();
  const parsed = new Date(timestamp).getTime();
  return Number.isNaN(parsed) ? null : parsed;
}

function getWaveStatus(readyAtMs, nowMs) {
  if (!readyAtMs) {
    return { wave: 3, maxRadiusKm: Infinity, label: 'Open to All' };
  }
  const ageSec = Math.max(0, (nowMs - readyAtMs) / 1000);
  if (ageSec < WAVE_1_SECONDS) {
    return {
      wave: 1,
      maxRadiusKm: WAVE_1_RADIUS_KM,
      label: `Wave 1 (${WAVE_1_RADIUS_KM} km)`,
    };
  }
  if (ageSec < WAVE_2_SECONDS) {
    return {
      wave: 2,
      maxRadiusKm: WAVE_2_RADIUS_KM,
      label: `Wave 2 (${WAVE_2_RADIUS_KM} km)`,
    };
  }
  return { wave: 3, maxRadiusKm: Infinity, label: 'Open to All' };
}

function getOrderPickupPos(order, readyMeta) {
  const fromOrder = toLeafletPos(order?.restaurant?.location);
  if (fromOrder) return fromOrder;
  if (
    readyMeta &&
    Number.isFinite(readyMeta.restaurantLat) &&
    Number.isFinite(readyMeta.restaurantLng)
  ) {
    return [readyMeta.restaurantLat, readyMeta.restaurantLng];
  }
  return null;
}

export default function DeliveryDashboard() {
  const { user } = useAuth();
  const { db, isFirebaseReady } = useFirebase();
  const initialPrefs = useMemo(() => loadDriverPrefs(), []);

  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('AVAILABLE');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  // Driver availability, location, dispatch & alert state
  const [isOnline, setIsOnline] = useState(Boolean(initialPrefs.isOnline));
  const [soundEnabled, setSoundEnabled] = useState(initialPrefs.soundEnabled !== false);
  const [dispatchMode, setDispatchMode] = useState(
    initialPrefs.dispatchMode === 'STRICT' ? 'STRICT' : 'WAVE'
  );
  const [strictRangeKm, setStrictRangeKm] = useState(
    RANGE_OPTIONS.some((o) => o.value === initialPrefs.strictRangeKm)
      ? initialPrefs.strictRangeKm
      : 'ALL'
  );
  const [driverLocation, setDriverLocation] = useState(() => {
    const loc = initialPrefs.driverLocation;
    if (loc && Number.isFinite(Number(loc.lat)) && Number.isFinite(Number(loc.lng))) {
      return {
        lat: Number(loc.lat),
        lng: Number(loc.lng),
        label: loc.label || 'Driver Location',
      };
    }
    return null;
  });
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState(null);
  const [notifStatus, setNotifStatus] = useState(() =>
    typeof window !== 'undefined' && typeof Notification !== 'undefined'
      ? Notification.permission
      : 'unsupported'
  );
  const [showPinModal, setShowPinModal] = useState(false);
  const [draftPin, setDraftPin] = useState(null);
  const [draftPinLabel, setDraftPinLabel] = useState('');

  const [readyMetaById, setReadyMetaById] = useState({});
  const [passedOrderIds, setPassedOrderIds] = useState(() => new Set());
  const [newOrderIds, setNewOrderIds] = useState(() => new Set());
  const [alertBanner, setAlertBanner] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const seenReadyIdsRef = useRef(new Set());
  const isOnlineRef = useRef(isOnline);
  const soundEnabledRef = useRef(soundEnabled);
  const driverLocationRef = useRef(driverLocation);
  const dispatchModeRef = useRef(dispatchMode);
  const strictRangeKmRef = useRef(strictRangeKm);

  useEffect(() => {
    isOnlineRef.current = isOnline;
    soundEnabledRef.current = soundEnabled;
    driverLocationRef.current = driverLocation;
    dispatchModeRef.current = dispatchMode;
    strictRangeKmRef.current = strictRangeKm;
    saveDriverPrefs({
      isOnline,
      soundEnabled,
      dispatchMode,
      strictRangeKm,
      driverLocation,
    });
  }, [isOnline, soundEnabled, dispatchMode, strictRangeKm, driverLocation]);

  const driverPos = useMemo(
    () => (driverLocation ? [driverLocation.lat, driverLocation.lng] : null),
    [driverLocation]
  );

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

  const triggerNewOrderAlert = useCallback((orderId, pickupDistKm) => {
    const shortCode = `#${orderId.slice(-6).toUpperCase()}`;
    const distText =
      typeof pickupDistKm === 'number' ? ` • ${pickupDistKm.toFixed(1)} km away` : '';

    setAlertBanner({
      orderId,
      message: `New pickup ready ${shortCode}${distText}`,
    });
    setNewOrderIds((prev) => {
      const next = new Set(prev);
      next.add(orderId);
      return next;
    });

    if (soundEnabledRef.current) {
      playNewOrderChime();
    }

    showOrderNotification({
      title: 'Foodsy: New Pickup Ready!',
      body: `Order ${shortCode} is ready for pickup${distText}.`,
      tag: `ready-${orderId}`,
    });
  }, []);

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
      (snapshot) => {
        const nextMeta = {};
        const currentIds = new Set();

        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data();
          currentIds.add(docSnap.id);
          nextMeta[docSnap.id] = {
            readyAtMs: toMs(data.readyAt) || toMs(data.updatedAt),
            restaurantLat: data.restaurantLat,
            restaurantLng: data.restaurantLng,
          };
        });

        setReadyMetaById(nextMeta);

        if (firstReadySnapshot) {
          firstReadySnapshot = false;
          currentIds.forEach((id) => seenReadyIdsRef.current.add(id));
          return;
        }

        // Check for newly arrived READY orders eligible for this online driver
        if (isOnlineRef.current) {
          snapshot.docChanges().forEach((change) => {
            if (change.type !== 'added') return;
            const orderId = change.doc.id;
            if (seenReadyIdsRef.current.has(orderId)) return;

            const data = change.doc.data();
            const dLoc = driverLocationRef.current;
            const rPos =
              Number.isFinite(data.restaurantLat) && Number.isFinite(data.restaurantLng)
                ? [data.restaurantLat, data.restaurantLng]
                : null;
            const distKm =
              dLoc && rPos ? haversineDistanceKm([dLoc.lat, dLoc.lng], rPos) : null;

            const eligibleNow = (() => {
              if (!dLoc || distKm === null) return true;
              if (dispatchModeRef.current === 'STRICT') {
                return (
                  strictRangeKmRef.current === 'ALL' ||
                  distKm <= Number(strictRangeKmRef.current)
                );
              }
              const wave = getWaveStatus(toMs(data.readyAt), Date.now());
              return distKm <= wave.maxRadiusKm;
            })();

            if (eligibleNow) {
              seenReadyIdsRef.current.add(orderId);
              triggerNewOrderAlert(orderId, distKm);
            }
          });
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
  }, [db, isFirebaseReady, user?._id, loadOrders, triggerNewOrderAlert]);

  useEffect(() => {
    if (isFirebaseReady) return undefined;
    const timer = setInterval(() => {
      loadOrders({ silent: true });
    }, 30000);
    return () => clearInterval(timer);
  }, [isFirebaseReady, loadOrders]);

  const rawAvailableOrders = useMemo(
    () => orders.filter((o) => o.status === 'READY' && !o.driver),
    [orders]
  );

  // Lightweight 5s ticker so Expanding Wave orders automatically unlock (zero backend hits)
  useEffect(() => {
    if (rawAvailableOrders.length === 0 || dispatchMode !== 'WAVE' || !driverPos) {
      return undefined;
    }
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 5000);
    return () => clearInterval(timer);
  }, [rawAvailableOrders.length, dispatchMode, driverPos]);

  const handleToggleOnline = async () => {
    const nextOnline = !isOnline;
    setIsOnline(nextOnline);
    if (nextOnline) {
      unlockAudio();
      const permission = await requestNotificationPermission();
      setNotifStatus(permission);
    } else {
      setAlertBanner(null);
    }
  };

  const handleUseMyGps = async () => {
    setLocationError(null);
    setLocating(true);
    try {
      const coords = await getCurrentPosition();
      setDriverLocation({
        lat: Number(coords.lat.toFixed(6)),
        lng: Number(coords.lng.toFixed(6)),
        label: 'Current GPS',
      });
    } catch (err) {
      setLocationError(err.message || 'Unable to detect your location.');
    } finally {
      setLocating(false);
    }
  };

  const openDemoPinModal = () => {
    setLocationError(null);
    setDraftPin(
      driverLocation ? { lat: driverLocation.lat, lng: driverLocation.lng } : null
    );
    setDraftPinLabel(driverLocation?.label || '');
    setShowPinModal(true);
  };

  const handleDraftPinChange = useCallback((coords, addressInfo) => {
    setDraftPin(coords);
    if (addressInfo) {
      const label = [addressInfo.street, addressInfo.city].filter(Boolean).join(', ');
      if (label) {
        setDraftPinLabel(label);
      }
    }
  }, []);

  const confirmDemoPin = () => {
    if (!draftPin) {
      setShowPinModal(false);
      return;
    }
    setDriverLocation({
      lat: draftPin.lat,
      lng: draftPin.lng,
      label: draftPinLabel.trim() || 'Demo Pin',
    });
    setShowPinModal(false);
  };

  const handlePassOrder = (orderId) => {
    setPassedOrderIds((prev) => {
      const next = new Set(prev);
      next.add(orderId);
      return next;
    });
    setNewOrderIds((prev) => {
      const next = new Set(prev);
      next.delete(orderId);
      return next;
    });
    if (alertBanner?.orderId === orderId) {
      setAlertBanner(null);
    }
  };

  const handleStatusUpdate = async (orderId, nextStatus) => {
    setActionError(null);
    setUpdatingOrderId(orderId);
    try {
      const data = await updateOrderStatus(orderId, nextStatus);
      setOrders((prev) => prev.map((o) => (o._id === orderId ? data.order : o)));
      setNewOrderIds((prev) => {
        const next = new Set(prev);
        next.delete(orderId);
        return next;
      });
      if (alertBanner?.orderId === orderId) {
        setAlertBanner(null);
      }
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

  const { visibleAvailable, waitingInEarlierWaveCount, passedVisibleCount } = useMemo(() => {
    let waitingCount = 0;
    let passedCount = 0;

    const enriched = rawAvailableOrders.map((order) => {
      const meta = readyMetaById[order._id];
      const pickupPos = getOrderPickupPos(order, meta);
      const dropPos = toLeafletPos(order.deliveryAddress?.location);
      const distanceToPickupKm =
        driverPos && pickupPos ? haversineDistanceKm(driverPos, pickupPos) : null;
      const tripDistanceKm =
        pickupPos && dropPos ? haversineDistanceKm(pickupPos, dropPos) : null;
      const wave =
        dispatchMode === 'WAVE'
          ? getWaveStatus(meta?.readyAtMs, nowMs)
          : null;

      return { order, distanceToPickupKm, tripDistanceKm, wave };
    });

    const filtered = enriched.filter((item) => {
      if (passedOrderIds.has(item.order._id)) {
        passedCount += 1;
        return false;
      }

      if (!driverPos || item.distanceToPickupKm === null) {
        return true;
      }

      if (dispatchMode === 'STRICT') {
        if (strictRangeKm === 'ALL') return true;
        return item.distanceToPickupKm <= Number(strictRangeKm);
      }

      // Expanding Wave mode
      if (item.distanceToPickupKm <= item.wave.maxRadiusKm) {
        return true;
      }
      waitingCount += 1;
      return false;
    });

    if (driverPos) {
      filtered.sort((a, b) => {
        const distA = a.distanceToPickupKm ?? Number.POSITIVE_INFINITY;
        const distB = b.distanceToPickupKm ?? Number.POSITIVE_INFINITY;
        return distA - distB;
      });
    }

    return {
      visibleAvailable: filtered,
      waitingInEarlierWaveCount: waitingCount,
      passedVisibleCount: passedCount,
    };
  }, [
    rawAvailableOrders,
    readyMetaById,
    driverPos,
    dispatchMode,
    strictRangeKm,
    passedOrderIds,
    nowMs,
  ]);

  const activeOrders = useMemo(
    () => orders.filter((o) => o.status === 'PICKED_UP'),
    [orders]
  );

  const completedOrders = useMemo(
    () => orders.filter((o) => o.status === 'DELIVERED'),
    [orders]
  );

  const displayedItems = useMemo(() => {
    if (activeTab === 'AVAILABLE') return visibleAvailable;
    const list = activeTab === 'ACTIVE' ? activeOrders : completedOrders;
    return list.map((order) => ({
      order,
      distanceToPickupKm: null,
      tripDistanceKm: null,
      wave: null,
    }));
  }, [activeTab, visibleAvailable, activeOrders, completedOrders]);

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
            Claim ready restaurant pickups nearby and complete customer deliveries.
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

      {/* New Nearby Pickup Banner */}
      {alertBanner && (
        <div className="mb-5 p-3.5 rounded-2xl bg-orange-600 text-white shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-semibold">
            <BellRing className="w-5 h-5 animate-bounce shrink-0" />
            <span>{alertBanner.message}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('AVAILABLE');
                setAlertBanner(null);
              }}
              className="px-3 py-1 rounded-lg bg-white text-orange-700 text-xs font-bold hover:bg-orange-50 cursor-pointer"
            >
              View
            </button>
            <button
              type="button"
              onClick={() => setAlertBanner(null)}
              aria-label="Dismiss alert"
              className="p-1 rounded-lg hover:bg-orange-500 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Driver Availability & Dispatch Range Panel */}
      <section className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm mb-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleToggleOnline}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                isOnline
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-gray-900 text-white hover:bg-gray-800'
              }`}
            >
              <Power className="w-3.5 h-3.5" />
              <span>{isOnline ? 'Online • Receiving Alerts' : 'Go Online'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) unlockAudio();
              }}
              title={soundEnabled ? 'Mute alert chime' : 'Unmute alert chime'}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-gray-400" />
              )}
              <span>{soundEnabled ? 'Sound On' : 'Muted'}</span>
            </button>

            {isOnline && notifStatus === 'granted' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                <Bell className="w-3 h-3" />
                <span>Browser alerts active</span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleUseMyGps}
              disabled={locating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-50 border border-cyan-200 text-xs font-semibold text-cyan-800 hover:bg-cyan-100 disabled:opacity-60 cursor-pointer"
            >
              {locating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Crosshair className="w-3.5 h-3.5" />
              )}
              <span>{locating ? 'Detecting...' : 'Use My GPS'}</span>
            </button>

            <button
              type="button"
              onClick={openDemoPinModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-gray-500" />
              <span>Set Demo Pin</span>
            </button>

            {driverLocation && (
              <button
                type="button"
                onClick={() => setDriverLocation(null)}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-xl text-xs text-gray-500 hover:text-gray-800 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100 text-xs">
          <div className="flex items-center gap-1.5 text-gray-600 min-w-0">
            <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0" />
            <span className="truncate">
              {driverLocation
                ? `Location: ${driverLocation.label}`
                : 'No driver pin set — showing all ready orders'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-gray-200 bg-gray-50 p-0.5">
              <button
                type="button"
                onClick={() => setDispatchMode('WAVE')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                  dispatchMode === 'WAVE'
                    ? 'bg-white text-indigo-700 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Expanding Wave
              </button>
              <button
                type="button"
                onClick={() => setDispatchMode('STRICT')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                  dispatchMode === 'STRICT'
                    ? 'bg-white text-gray-900 shadow-sm'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Strict Range
              </button>
            </div>

            {dispatchMode === 'STRICT' && (
              <div className="flex items-center gap-1">
                {RANGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStrictRangeKm(opt.value)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                      strictRangeKm === opt.value
                        ? 'bg-gray-900 text-white border-gray-900'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {locationError && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            {locationError}
          </p>
        )}
      </section>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-6">
        <div className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-gray-500">Available Pickups</p>
            <p className="text-2xl font-bold text-orange-600 mt-1">
              {visibleAvailable.length}
            </p>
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
            <p className="text-2xl font-bold text-emerald-600 mt-1">
              {completedOrders.length}
            </p>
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

      {/* Tabs & Utility Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex flex-wrap rounded-xl border border-gray-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab('AVAILABLE')}
            className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === 'AVAILABLE'
                ? 'bg-orange-600 text-white'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Available Pickups ({visibleAvailable.length})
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

        {activeTab === 'AVAILABLE' && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {waitingInEarlierWaveCount > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium">
                {waitingInEarlierWaveCount} order
                {waitingInEarlierWaveCount === 1 ? '' : 's'} expanding soon
              </span>
            )}
            {passedVisibleCount > 0 && (
              <button
                type="button"
                onClick={() => setPassedOrderIds(new Set())}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-gray-200 bg-white text-gray-600 font-medium hover:bg-gray-50 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Restore passed ({passedVisibleCount})</span>
              </button>
            )}
          </div>
        )}
      </div>

      {displayedItems.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
          <Truck className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-gray-900">
            {activeTab === 'AVAILABLE'
              ? waitingInEarlierWaveCount > 0
                ? 'Waiting for nearby wave to expand'
                : 'No orders ready for pickup'
              : activeTab === 'ACTIVE'
              ? 'No active deliveries'
              : 'No completed deliveries yet'}
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            {activeTab === 'AVAILABLE'
              ? waitingInEarlierWaveCount > 0
                ? `${waitingInEarlierWaveCount} ready order(s) further away will unlock automatically within 60 seconds.`
                : dispatchMode === 'STRICT' && strictRangeKm !== 'ALL' && driverPos
                ? `No ready orders within ${strictRangeKm} km right now. Switch to Expanding Wave or All to see more.`
                : 'New orders marked READY by restaurants will appear here automatically.'
              : activeTab === 'ACTIVE'
              ? 'Claim an available pickup to start delivering.'
              : 'Your delivered orders will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {displayedItems.map(({ order, distanceToPickupKm, tripDistanceKm, wave }) => (
            <DeliveryJobCard
              key={order._id}
              order={order}
              onStatusUpdate={handleStatusUpdate}
              updatingOrderId={updatingOrderId}
              distanceToPickupKm={distanceToPickupKm}
              tripDistanceKm={tripDistanceKm}
              waveLabel={activeTab === 'AVAILABLE' && driverPos ? wave?.label : null}
              isNewAlert={newOrderIds.has(order._id)}
              onPass={activeTab === 'AVAILABLE' ? handlePassOrder : null}
            />
          ))}
        </div>
      )}

      {/* Demo Driver Pin Modal */}
      {showPinModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="driver-pin-modal-title"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 id="driver-pin-modal-title" className="text-base font-bold text-gray-900">
                Set Driver Location
              </h2>
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <LocationPicker
              value={draftPin}
              onChange={handleDraftPinChange}
              label="Drag or click on map to simulate driver position"
              heightClass="h-64"
            />

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!draftPin}
                onClick={confirmDemoPin}
                className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 disabled:opacity-50 cursor-pointer"
              >
                Apply Pin
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
