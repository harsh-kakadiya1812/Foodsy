import { Banknote, Check, ChefHat, Clock, MapPin, PackageCheck, Phone, QrCode, User, X } from 'lucide-react';
import StatusBadge from '../common/StatusBadge';

export default function OrderCard({ order, onStatusUpdate, updatingOrderId }) {
  const isUpdating = updatingOrderId === order._id;
  const orderCode = `#${order._id.slice(-6).toUpperCase()}`;
  const createdTime = new Date(order.createdAt).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-gray-100">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-bold text-sm text-gray-900">{orderCode}</span>
            <StatusBadge status={order.status} />
            {order.restaurant?.name && (
              <span className="text-xs font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                {order.restaurant.name}
              </span>
            )}
          </div>
          <p className="inline-flex items-center gap-1 text-xs text-gray-500 mt-1">
            <Clock className="w-3.5 h-3.5" />
            <span>{createdTime}</span>
          </p>
        </div>

        <div className="text-right">
          <p className="text-lg font-bold text-gray-900">₹{order.total}</p>
          <p className="inline-flex items-center gap-1 text-xs font-medium text-gray-600 mt-0.5">
            {order.paymentMethod === 'UPI_QR' ? (
              <QrCode className="w-3.5 h-3.5 text-orange-600" />
            ) : (
              <Banknote className="w-3.5 h-3.5 text-emerald-600" />
            )}
            <span>{order.paymentMethod === 'UPI_QR' ? 'UPI QR' : 'COD'}</span>
            <span
              className={`ml-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                order.paymentStatus === 'PAID'
                  ? 'bg-green-50 text-green-700'
                  : 'bg-amber-50 text-amber-700'
              }`}
            >
              {order.paymentStatus}
            </span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div className="bg-gray-50 rounded-xl p-3 space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Customer</p>
          <p className="font-medium text-gray-900 flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-gray-400" />
            <span>{order.customer?.name || 'Customer'}</span>
          </p>
          {order.customer?.phone && (
            <p className="text-xs text-gray-600 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-gray-400" />
              <span>{order.customer.phone}</span>
            </p>
          )}
          {order.deliveryAddress && (
            <p className="text-xs text-gray-600 flex items-start gap-1.5 pt-1">
              <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0 mt-0.5" />
              <span>
                <span className="font-medium">{order.deliveryAddress.label}:</span>{' '}
                {order.deliveryAddress.street}, {order.deliveryAddress.city} -{' '}
                {order.deliveryAddress.pincode}
              </span>
            </p>
          )}
        </div>

        <div className="bg-gray-50 rounded-xl p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">
            Items ({order.items.reduce((sum, i) => sum + i.quantity, 0)})
          </p>
          <ul className="space-y-1.5 text-xs">
            {order.items.map((item, idx) => (
              <li key={`${item.menuItem}-${idx}`} className="flex items-center justify-between gap-2">
                <span className="text-gray-800 font-medium">
                  {item.quantity} × {item.name}
                </span>
                <span className="text-gray-600 tabular-nums">₹{item.price * item.quantity}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        {order.status === 'PLACED' && (
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onStatusUpdate(order._id, 'CANCELLED')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Reject</span>
            </button>
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onStatusUpdate(order._id, 'CONFIRMED')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{isUpdating ? 'Updating...' : 'Accept Order'}</span>
            </button>
          </div>
        )}

        {order.status === 'CONFIRMED' && (
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onStatusUpdate(order._id, 'CANCELLED')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Cancel</span>
            </button>
            <button
              type="button"
              disabled={isUpdating}
              onClick={() => onStatusUpdate(order._id, 'PREPARING')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <ChefHat className="w-4 h-4" />
              <span>{isUpdating ? 'Updating...' : 'Start Preparing'}</span>
            </button>
          </div>
        )}

        {order.status === 'PREPARING' && (
          <button
            type="button"
            disabled={isUpdating}
            onClick={() => onStatusUpdate(order._id, 'READY')}
            className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 text-white text-xs font-semibold hover:bg-purple-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <PackageCheck className="w-4 h-4" />
            <span>{isUpdating ? 'Updating...' : 'Mark Ready for Pickup'}</span>
          </button>
        )}

        {order.status === 'READY' && (
          <p className="text-xs font-medium text-purple-700 ml-auto">
            Waiting for a delivery partner to pick up this order.
          </p>
        )}
      </div>
    </div>
  );
}
