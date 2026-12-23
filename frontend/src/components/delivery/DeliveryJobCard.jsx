import { useMemo } from 'react';
import {
  Banknote,
  CheckCircle2,
  Clock,
  LocateFixed,
  MapPin,
  Navigation,
  Package,
  Phone,
  QrCode,
  Square,
  Store,
  Truck,
  User,
} from 'lucide-react';
import StatusBadge from '../common/StatusBadge';
import { useDriverLocationBroadcast } from '../../hooks/useDriverLocationBroadcast';
import { formatRelativeTime, toLeafletPos } from '../../utils/geo';

export default function DeliveryJobCard({
  order,
  onStatusUpdate,
  updatingOrderId,
  distanceToPickupKm = null,
  tripDistanceKm = null,
  waveLabel = null,
  isNewAlert = false,
  onPass = null,
}) {
  const isUpdating = updatingOrderId === order._id;
  const orderCode = `#${order._id.slice(-6).toUpperCase()}`;
  const createdTime = new Date(order.createdAt).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
  const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);
  const isCodPending = order.paymentMethod === 'COD' && order.paymentStatus === 'PENDING';

  const restaurantPos = useMemo(
    () => toLeafletPos(order.restaurant?.location),
    [order.restaurant?.location]
  );
  const customerPos = useMemo(
    () => toLeafletPos(order.deliveryAddress?.location),
    [order.deliveryAddress?.location]
  );

  const broadcast = useDriverLocationBroadcast({
    orderId: order._id,
    orderStatus: order.status,
    restaurantPos,
    customerPos,
  });

  return (
    <article
      className={`bg-white rounded-2xl p-5 shadow-sm flex flex-col gap-4 transition-all ${
        isNewAlert
          ? 'border-2 border-orange-400 ring-2 ring-orange-100'
          : 'border border-gray-200'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-gray-100">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-bold text-sm text-gray-900">{orderCode}</span>
            <StatusBadge status={order.status} />
            {isNewAlert && order.status === 'READY' && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-orange-600 text-white">
                NEW
              </span>
            )}
            {order.status === 'READY' && waveLabel && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                {waveLabel}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <p className="inline-flex items-center gap-1 text-xs text-gray-500">
              <Clock className="w-3.5 h-3.5" />
              <span>Placed {createdTime}</span>
            </p>
            {order.status === 'READY' && typeof distanceToPickupKm === 'number' && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-orange-50 text-orange-700 border border-orange-200 tabular-nums">
                {distanceToPickupKm.toFixed(1)} km to pickup
              </span>
            )}
            {order.status === 'READY' && typeof tripDistanceKm === 'number' && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-700 tabular-nums">
                Trip: {tripDistanceKm.toFixed(1)} km
              </span>
            )}
          </div>
        </div>

        <div className="text-right">
          <p className="text-lg font-bold text-gray-900">₹{order.total}</p>
          {isCodPending ? (
            <span className="inline-flex items-center gap-1 mt-0.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
              <Banknote className="w-3.5 h-3.5" />
              <span>Collect ₹{order.total} Cash (COD)</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 mt-0.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-50 text-green-700 border border-green-200">
              {order.paymentMethod === 'UPI_QR' ? (
                <QrCode className="w-3.5 h-3.5" />
              ) : (
                <Banknote className="w-3.5 h-3.5" />
              )}
              <span>
                {order.paymentMethod === 'UPI_QR' ? 'Prepaid (UPI)' : 'COD Paid'}
              </span>
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div className="bg-orange-50/60 border border-orange-100 rounded-xl p-3.5 space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-orange-700">
            Pickup From
          </p>
          <p className="font-semibold text-gray-900 flex items-center gap-1.5">
            <Store className="w-4 h-4 text-orange-600 shrink-0" />
            <span>{order.restaurant?.name || 'Restaurant'}</span>
          </p>
          {order.restaurant?.address && (
            <p className="text-xs text-gray-600 flex items-start gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
              <span>{order.restaurant.address}</span>
            </p>
          )}
        </div>

        <div className="bg-gray-50 border border-gray-100 rounded-xl p-3.5 space-y-1.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">
            Deliver To
          </p>
          <p className="font-semibold text-gray-900 flex items-center gap-1.5">
            <User className="w-4 h-4 text-gray-500 shrink-0" />
            <span>{order.customer?.name || 'Customer'}</span>
          </p>
          {order.customer?.phone && (
            <p className="text-xs text-gray-600 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-gray-400 shrink-0" />
              <span>{order.customer.phone}</span>
            </p>
          )}
          {order.deliveryAddress && (
            <p className="text-xs text-gray-600 flex items-start gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
              <span>
                <span className="font-medium">{order.deliveryAddress.label}:</span>{' '}
                {order.deliveryAddress.street}, {order.deliveryAddress.city} -{' '}
                {order.deliveryAddress.pincode}
              </span>
            </p>
          )}
        </div>
      </div>

      {order.status === 'PICKED_UP' && (
        <div className="bg-cyan-50/70 border border-cyan-200 rounded-xl p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-cyan-900 flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-cyan-700" />
                <span>Live Location Sharing</span>
              </span>
              {broadcast.mode === 'gps' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Sharing GPS
                </span>
              )}
              {broadcast.mode === 'sim' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-cyan-100 text-cyan-800">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-600 animate-pulse" />
                  Simulating Route
                </span>
              )}
            </div>

            {broadcast.lastSentAt && (
              <span className="text-[11px] text-cyan-800">
                Last sent {formatRelativeTime(broadcast.lastSentAt)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {broadcast.mode === 'off' ? (
              <>
                <button
                  type="button"
                  disabled={!broadcast.canBroadcast}
                  onClick={broadcast.startGps}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 text-white text-xs font-semibold hover:bg-cyan-700 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  <LocateFixed className="w-3.5 h-3.5" />
                  <span>Share Live GPS</span>
                </button>
                {broadcast.canSimulate && (
                  <button
                    type="button"
                    disabled={!broadcast.canBroadcast}
                    onClick={broadcast.startSimulation}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-cyan-300 text-cyan-800 text-xs font-semibold hover:bg-cyan-50 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Simulate Movement</span>
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={broadcast.stop}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Stop Sharing</span>
              </button>
            )}
          </div>

          {broadcast.error && (
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              {broadcast.error}
            </p>
          )}

          {!broadcast.canBroadcast ? (
            <p className="text-[11px] text-cyan-800/80">
              Live tracking requires Firebase to be connected.
            </p>
          ) : (
            <p className="text-[11px] text-cyan-800/80">
              {broadcast.mode === 'gps'
                ? 'Updates stream straight to the customer via Firestore. Keep this tab open while delivering.'
                : broadcast.mode === 'sim'
                ? 'Demo mode: smoothly moving from restaurant to customer via Firestore (zero backend hits).'
                : broadcast.canSimulate
                ? 'Share real GPS on your phone, or use Simulate Movement to test on desktop.'
                : 'Share real GPS on your phone (map pins are missing for simulation).'}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-1.5 text-xs text-gray-600">
          <Package className="w-4 h-4 text-gray-400 shrink-0" />
          <span>
            <span className="font-semibold text-gray-800">{itemCount} items:</span>{' '}
            {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
          </span>
        </div>

        {order.status === 'READY' && (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {onPass && (
              <button
                type="button"
                disabled={isUpdating}
                onClick={() => onPass(order._id)}
                className="px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-gray-600 text-xs font-semibold hover:bg-gray-50 hover:text-gray-900 disabled:opacity-60 transition-colors cursor-pointer"
              >
                Pass
              </button>
            )}
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onStatusUpdate(order._id, 'PICKED_UP')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Truck className="w-4 h-4" />
              <span>{isUpdating ? 'Claiming...' : 'Accept & Mark Picked Up'}</span>
            </button>
          </div>
        )}

        {order.status === 'PICKED_UP' && (
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => onStatusUpdate(order._id, 'DELIVERED')}
            className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {isUpdating
                ? 'Updating...'
                : isCodPending
                ? 'Mark Delivered & Cash Collected'
                : 'Mark Delivered'}
            </span>
          </button>
        )}
      </div>
    </article>
  );
}
