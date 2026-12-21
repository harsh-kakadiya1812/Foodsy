const STATUS_CONFIG = {
  PENDING_PAYMENT: {
    label: 'Pending Payment',
    classes: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  PLACED: {
    label: 'Placed',
    classes: 'bg-blue-50 text-blue-700 border-blue-200',
  },
  CONFIRMED: {
    label: 'Confirmed',
    classes: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  PREPARING: {
    label: 'Preparing',
    classes: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  READY: {
    label: 'Ready for Pickup',
    classes: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  PICKED_UP: {
    label: 'Picked Up',
    classes: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  },
  DELIVERED: {
    label: 'Delivered',
    classes: 'bg-green-50 text-green-700 border-green-200',
  },
  CANCELLED: {
    label: 'Cancelled',
    classes: 'bg-red-50 text-red-700 border-red-200',
  },
};

export default function StatusBadge({ status, className = '' }) {
  const config = STATUS_CONFIG[status] || {
    label: status || 'Unknown',
    classes: 'bg-gray-100 text-gray-700 border-gray-200',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${config.classes} ${className}`}
    >
      {config.label}
    </span>
  );
}
