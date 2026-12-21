import {
  Banknote,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Phone,
  QrCode,
  Store,
  Truck,
  User,
} from 'lucide-react';
import StatusBadge from '../common/StatusBadge';

export default function DeliveryJobCard({ order, onStatusUpdate, updatingOrderId }) {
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

  return (
    <article className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-gray-100">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-bold text-sm text-gray-900">{orderCode}</span>
            <StatusBadge status={order.status} />
          </div>
          <p className="inline-flex items-center gap-1 text-xs text-gray-500 mt-1">
            <Clock className="w-3.5 h-3.5" />
            <span>Placed {createdTime}</span>
          </p>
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

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-1.5 text-xs text-gray-600">
          <Package className="w-4 h-4 text-gray-400 shrink-0" />
          <span>
            <span className="font-semibold text-gray-800">{itemCount} items:</span>{' '}
            {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
          </span>
        </div>

        {order.status === 'READY' && (
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => onStatusUpdate(order._id, 'PICKED_UP')}
            className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Truck className="w-4 h-4" />
            <span>{isUpdating ? 'Claiming...' : 'Accept & Mark Picked Up'}</span>
          </button>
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
