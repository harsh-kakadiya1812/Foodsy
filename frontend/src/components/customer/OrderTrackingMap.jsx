import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import { Clock, MapPin, Navigation } from 'lucide-react';
import {
  DEFAULT_MAP_CENTER,
  estimateEtaMins,
  formatRelativeTime,
  haversineDistanceKm,
} from '../../utils/geo';

const STALE_THRESHOLD_MS = 60 * 1000;

function toTimestampMs(value) {
  if (!value) return null;
  if (typeof value === 'number') return value;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (value instanceof Date) return value.getTime();
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? null : parsed;
}

function createBadgeIcon(label, bgColor) {
  return L.divIcon({
    className: 'foodsy-div-icon',
    html: `
      <div style="width:34px;height:34px;border-radius:9999px;background:${bgColor};color:#fff;border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;font-weight:700;font-size:12px;">
        ${label}
      </div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
  });
}

function createDriverIcon(bearing = 0) {
  const angle = Number.isFinite(Number(bearing)) ? Number(bearing) : 0;
  return L.divIcon({
    className: 'foodsy-div-icon',
    html: `
      <div class="foodsy-driver-marker" style="width:36px;height:36px;border-radius:9999px;background:#0891b2;color:#fff;border:3px solid #fff;box-shadow:0 4px 12px rgba(8,145,178,0.45);display:flex;align-items:center;justify-content:center;transform:rotate(${angle}deg);">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/>
        </svg>
      </div>
    `,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

function FitMapBounds({ restaurantPos, customerPos, hasDriver }) {
  const map = useMap();
  const fittedKeyRef = useRef('');

  useEffect(() => {
    const points = [restaurantPos, customerPos].filter(Boolean);
    if (points.length === 0) return;

    const key = `${points.map((p) => `${p[0].toFixed(4)},${p[1].toFixed(4)}`).join('|')}|${hasDriver}`;
    if (fittedKeyRef.current === key) return;
    fittedKeyRef.current = key;

    if (points.length === 1) {
      map.setView(points[0], 15);
    } else {
      map.fitBounds(points, { padding: [48, 48], maxZoom: 16 });
    }
  }, [map, restaurantPos, customerPos, hasDriver]);

  return null;
}

/**
 * Customer-facing live order tracking map powered by Leaflet + OpenStreetMap.
 * Receives real-time `driverLocation` directly from Firestore `onSnapshot`.
 */
export default function OrderTrackingMap({
  restaurantPos = null,
  customerPos = null,
  driverLocation = null,
  restaurantName = 'Restaurant',
  orderStatus = 'PLACED',
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  const driverLat = driverLocation?.lat;
  const driverLng = driverLocation?.lng;
  const hasDriverCoords =
    driverLat !== undefined &&
    driverLng !== undefined &&
    Number.isFinite(Number(driverLat)) &&
    Number.isFinite(Number(driverLng));

  const driverPos = useMemo(
    () => (hasDriverCoords ? [Number(driverLat), Number(driverLng)] : null),
    [hasDriverCoords, driverLat, driverLng]
  );

  const updatedMs = toTimestampMs(driverLocation?.updatedAt);
  const isStale = Boolean(updatedMs && nowMs - updatedMs > STALE_THRESHOLD_MS);
  const isLive = Boolean(driverPos && orderStatus === 'PICKED_UP' && !isStale);

  useEffect(() => {
    if (!hasDriverCoords) return undefined;
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 5000);
    return () => clearInterval(timer);
  }, [hasDriverCoords]);

  const restaurantIcon = useMemo(() => createBadgeIcon('R', '#ea580c'), []);
  const customerIcon = useMemo(() => createBadgeIcon('H', '#16a34a'), []);
  const driverIcon = useMemo(
    () => createDriverIcon(driverLocation?.bearing ?? 0),
    [driverLocation?.bearing]
  );

  const hasAnyPin = Boolean(restaurantPos || customerPos || driverPos);

  const remainingDistanceKm = useMemo(() => {
    if (driverPos && customerPos) {
      return haversineDistanceKm(driverPos, customerPos);
    }
    if (restaurantPos && customerPos) {
      return haversineDistanceKm(restaurantPos, customerPos);
    }
    return null;
  }, [driverPos, restaurantPos, customerPos]);

  const etaMins = estimateEtaMins(remainingDistanceKm);

  const routePositions = useMemo(() => {
    if (orderStatus === 'PICKED_UP' && driverPos && customerPos) {
      return restaurantPos ? [restaurantPos, driverPos, customerPos] : [driverPos, customerPos];
    }
    if (restaurantPos && customerPos) {
      return [restaurantPos, customerPos];
    }
    return [];
  }, [orderStatus, restaurantPos, driverPos, customerPos]);

  if (!hasAnyPin) {
    return (
      <div className="bg-white border border-gray-200 rounded-2xl p-6 text-center shadow-sm mb-6">
        <MapPin className="w-8 h-8 text-gray-300 mx-auto mb-2" />
        <p className="text-sm font-semibold text-gray-800">Map unavailable for this order</p>
        <p className="text-xs text-gray-500 mt-1">
          Location pins were not saved for this restaurant or delivery address.
        </p>
      </div>
    );
  }

  const initialCenter = driverPos || customerPos || restaurantPos || DEFAULT_MAP_CENTER;

  return (
    <section className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm mb-6">
      <div className="px-4 py-3 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
            <Navigation className="w-4 h-4 text-orange-600" />
            <span>Delivery Map</span>
          </h2>

          {driverPos && orderStatus === 'PICKED_UP' ? (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                isLive ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isLive ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                }`}
              />
              {isLive ? 'Driver Live' : 'Signal Stale'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-600">
              {orderStatus === 'PICKED_UP' ? 'Waiting for driver GPS' : 'Route Preview'}
            </span>
          )}

          {driverLocation?.isSimulated && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-50 text-cyan-700 border border-cyan-200">
              Simulated
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-gray-600">
          {remainingDistanceKm !== null && (
            <span className="font-semibold text-gray-800">
              {remainingDistanceKm.toFixed(1)} km away
              {etaMins !== null && orderStatus === 'PICKED_UP' ? ` • ~${etaMins} min ETA` : ''}
            </span>
          )}
          {updatedMs && (
            <span className="inline-flex items-center gap-1 text-[11px] text-gray-500">
              <Clock className="w-3 h-3" />
              <span>Updated {formatRelativeTime(updatedMs)}</span>
            </span>
          )}
        </div>
      </div>

      <div className="w-full h-64 sm:h-80 bg-gray-100">
        <MapContainer center={initialCenter} zoom={14} scrollWheelZoom={false} className="w-full h-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitMapBounds
            restaurantPos={restaurantPos}
            customerPos={customerPos}
            hasDriver={Boolean(driverPos)}
          />

          {routePositions.length >= 2 && (
            <Polyline
              positions={routePositions}
              pathOptions={{ color: '#ea580c', weight: 3, dashArray: '6 8', opacity: 0.75 }}
            />
          )}

          {restaurantPos && (
            <Marker position={restaurantPos} icon={restaurantIcon}>
              <Popup>{restaurantName} (Pickup)</Popup>
            </Marker>
          )}

          {customerPos && (
            <Marker position={customerPos} icon={customerIcon}>
              <Popup>Delivery Address</Popup>
            </Marker>
          )}

          {driverPos && (
            <Marker position={driverPos} icon={driverIcon}>
              <Popup>
                Delivery Partner{driverLocation?.isSimulated ? ' (Simulated)' : ''}
              </Popup>
            </Marker>
          )}
        </MapContainer>
      </div>

      <div className="px-4 py-2 bg-gray-50 border-t border-gray-100 flex flex-wrap items-center gap-4 text-[11px] text-gray-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-orange-600 inline-block" />
          Restaurant
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-green-600 inline-block" />
          Delivery Address
        </span>
        {orderStatus === 'PICKED_UP' && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-600 inline-block" />
            Delivery Partner
          </span>
        )}
      </div>
    </section>
  );
}
