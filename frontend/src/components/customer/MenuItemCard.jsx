import { Minus, Plus, Utensils } from 'lucide-react';

export default function MenuItemCard({
  item,
  isRestaurantOpen = true,
  quantity = 0,
  onAddToCart,
  onUpdateQuantity,
}) {
  const { name, description, category, price, isVeg, isAvailable = true, image } = item;
  const canOrder = isAvailable && isRestaurantOpen;

  return (
    <div
      className={`bg-white rounded-2xl border border-gray-200 p-4 flex items-start justify-between gap-4 transition-shadow ${
        isAvailable ? 'hover:shadow-sm' : 'opacity-65 bg-gray-50'
      }`}
    >
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1.5">
          <span
            title={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
            className={`inline-flex items-center justify-center w-4 h-4 rounded-sm border ${
              isVeg ? 'border-green-600' : 'border-red-600'
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${isVeg ? 'bg-green-600' : 'bg-red-600'}`}
            />
          </span>
          {category && (
            <span className="text-[11px] font-medium text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
              {category}
            </span>
          )}
          {!isAvailable && (
            <span className="text-[11px] font-semibold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">
              Unavailable
            </span>
          )}
        </div>

        <h4 className="font-semibold text-gray-900 text-base leading-snug">{name}</h4>
        <p className="text-sm font-semibold text-gray-800 mt-1">₹{price}</p>

        {description && (
          <p className="text-xs text-gray-500 mt-1.5 line-clamp-2">{description}</p>
        )}
      </div>

      <div className="flex flex-col items-center gap-2 shrink-0">
        {image ? (
          <img
            src={image}
            alt={name}
            className="w-24 h-24 rounded-xl object-cover border border-gray-100"
          />
        ) : (
          <div className="w-24 h-24 rounded-xl bg-orange-50 text-orange-300 flex items-center justify-center border border-orange-100">
            <Utensils className="w-7 h-7" />
          </div>
        )}

        {quantity > 0 && onUpdateQuantity ? (
          <div className="inline-flex items-center justify-between w-24 rounded-lg border border-orange-500 bg-orange-50 text-orange-700 overflow-hidden">
            <button
              type="button"
              aria-label={`Decrease quantity of ${name}`}
              onClick={() => onUpdateQuantity(item._id, quantity - 1)}
              className="p-1.5 hover:bg-orange-100 transition-colors cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-bold tabular-nums">{quantity}</span>
            <button
              type="button"
              aria-label={`Increase quantity of ${name}`}
              disabled={!canOrder}
              onClick={() => onUpdateQuantity(item._id, quantity + 1)}
              className="p-1.5 hover:bg-orange-100 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          onAddToCart && (
            <button
              type="button"
              disabled={!canOrder}
              onClick={() => onAddToCart(item)}
              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-orange-500 text-orange-600 bg-white hover:bg-orange-50 disabled:opacity-45 disabled:cursor-not-allowed transition-colors w-24 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          )
        )}
      </div>
    </div>
  );
}
