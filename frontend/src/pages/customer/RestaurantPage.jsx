import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Loader2, MapPin, Search, ShoppingBag, Star, UtensilsCrossed } from 'lucide-react';
import { fetchRestaurantById, fetchRestaurantReviews } from '../../api/api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import MenuItemCard from '../../components/customer/MenuItemCard';

export default function RestaurantPage() {
  const { id } = useParams();
  const { isAuthenticated, user } = useAuth();
  const canPlaceOrders = !isAuthenticated || user?.role === 'CUSTOMER';

  const [restaurant, setRestaurant] = useState(null);
  const [menuItems, setMenuItems] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [vegOnly, setVegOnly] = useState(false);
  const [menuSearch, setMenuSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [conflictPrompt, setConflictPrompt] = useState(null);

  const {
    restaurant: cartRestaurant,
    itemCount,
    subtotal,
    addItem,
    replaceCartWithItem,
    updateQuantity,
    getItemQuantity,
  } = useCart();

  const loadRestaurant = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, reviewData] = await Promise.all([
        fetchRestaurantById(id),
        fetchRestaurantReviews(id).catch(() => ({ reviews: [] })),
      ]);
      setRestaurant(data.restaurant);
      setMenuItems(data.menuItems || []);
      setReviews(reviewData.reviews || []);
    } catch (err) {
      setError(err.message || 'Failed to load restaurant');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadRestaurant();
  }, [loadRestaurant]);

  const categories = useMemo(() => {
    const unique = new Set(menuItems.map((item) => item.category).filter(Boolean));
    return ['All', ...Array.from(unique)];
  }, [menuItems]);

  const filteredItems = useMemo(() => {
    const query = menuSearch.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (vegOnly && !item.isVeg) return false;
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (
        query &&
        !item.name.toLowerCase().includes(query) &&
        !(item.description || '').toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [menuItems, vegOnly, selectedCategory, menuSearch]);

  const groupedItems = useMemo(() => {
    return filteredItems.reduce((groups, item) => {
      const category = item.category || 'Menu';
      if (!groups[category]) groups[category] = [];
      groups[category].push(item);
      return groups;
    }, {});
  }, [filteredItems]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-gray-500">
        <Loader2 className="w-8 h-8 animate-spin text-orange-500 mb-3" />
        <p className="text-sm font-medium">Loading menu...</p>
      </div>
    );
  }

  if (error || !restaurant) {
    return (
      <div className="max-w-md mx-auto my-16 px-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center shadow-sm">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-red-50 text-red-500 mb-3">
            <UtensilsCrossed className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-semibold text-gray-900">
            {error || 'Restaurant not found'}
          </h2>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-lg bg-orange-500 text-white text-xs font-semibold hover:bg-orange-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Restaurants
          </Link>
        </div>
      </div>
    );
  }

  const categoryEntries = Object.entries(groupedItems);

  const handleAddToCart = (item) => {
    const result = addItem(item, restaurant);
    if (result.conflict) {
      setConflictPrompt({
        item,
        currentRestaurant: result.currentRestaurant,
      });
    }
  };

  const handleConfirmReplaceCart = () => {
    if (!conflictPrompt) return;
    replaceCartWithItem(conflictPrompt.item, restaurant);
    setConflictPrompt(null);
  };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-orange-600 mb-5 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        All Restaurants
      </Link>

      {/* Restaurant Header */}
      <section className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm mb-8">
        <div className="md:flex">
          <div className="md:w-72 h-52 md:h-auto bg-gray-100 shrink-0">
            {restaurant.image ? (
              <img
                src={restaurant.image}
                alt={restaurant.name}
                className={`w-full h-full object-cover ${
                  !restaurant.isOpen ? 'grayscale opacity-75' : ''
                }`}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-orange-50 text-orange-400">
                <UtensilsCrossed className="w-10 h-10" />
              </div>
            )}
          </div>

          <div className="p-6 flex-1 flex flex-col justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-2xl font-bold text-gray-900">{restaurant.name}</h1>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-semibold ${
                    restaurant.isOpen
                      ? 'bg-green-100 text-green-700'
                      : 'bg-gray-200 text-gray-700'
                  }`}
                >
                  {restaurant.isOpen ? 'Open Now' : 'Currently Closed'}
                </span>
              </div>

              {restaurant.cuisines?.length > 0 && (
                <p className="text-sm text-gray-500 mt-1">{restaurant.cuisines.join(' • ')}</p>
              )}

              {restaurant.description && (
                <p className="text-sm text-gray-600 mt-3">{restaurant.description}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-3 border-t border-gray-100 text-xs text-gray-600">
              <span className="inline-flex items-center gap-1 font-semibold text-green-700 bg-green-50 px-2.5 py-1 rounded-lg">
                <Star className="w-3.5 h-3.5 fill-green-600 text-green-600" />
                {restaurant.avgRating > 0 ? restaurant.avgRating.toFixed(1) : 'New'}
                {restaurant.totalReviews > 0 && (
                  <span className="font-normal text-green-600/80">
                    ({restaurant.totalReviews} reviews)
                  </span>
                )}
              </span>

              <span className="inline-flex items-center gap-1.5 font-medium">
                <Clock className="w-4 h-4 text-orange-500" />
                {restaurant.prepTimeMins} mins prep
              </span>

              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-gray-400" />
                {restaurant.address}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Non-customer notice */}
      {!canPlaceOrders && (
        <div className="mb-6 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-800">
          You are signed in as <span className="font-bold">{user?.role}</span>. Switch to a Customer account to add items and place orders.
        </div>
      )}

      {/* Menu Filters */}
      <section className="flex flex-col gap-4 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={menuSearch}
              onChange={(e) => setMenuSearch(e.target.value)}
              placeholder="Search dishes..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-gray-200 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-orange-400"
            />
          </div>

          <button
            type="button"
            onClick={() => setVegOnly((prev) => !prev)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
              vegOnly
                ? 'bg-green-50 border-green-600 text-green-700'
                : 'bg-white border-gray-200 text-gray-700 hover:border-gray-300'
            }`}
          >
            <span className="w-2.5 h-2.5 rounded-full bg-green-600" />
            Veg Only
          </button>
        </div>

        {categories.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {categories.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer ${
                    active
                      ? 'bg-gray-900 text-white border-gray-900'
                      : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Menu Sections */}
      {categoryEntries.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
          <p className="text-sm font-medium text-gray-600">
            No dishes match your current filters.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {categoryEntries.map(([category, items]) => (
            <section key={category}>
              <h2 className="text-lg font-bold text-gray-900 mb-3 flex items-center gap-2">
                {category}
                <span className="text-xs font-medium text-gray-400">({items.length})</span>
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {items.map((item) => (
                  <MenuItemCard
                    key={item._id}
                    item={item}
                    isRestaurantOpen={restaurant.isOpen}
                    quantity={canPlaceOrders ? getItemQuantity(item._id) : 0}
                    onAddToCart={canPlaceOrders ? handleAddToCart : undefined}
                    onUpdateQuantity={canPlaceOrders ? updateQuantity : undefined}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Customer Reviews */}
      <section className="mt-10 pt-8 border-t border-gray-200">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-lg font-bold text-gray-900">
            Customer Reviews
            <span className="ml-2 text-xs font-medium text-gray-400">
              ({reviews.length})
            </span>
          </h2>
          {restaurant.totalReviews > 0 && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-50 px-2.5 py-1 rounded-lg">
              <Star className="w-3.5 h-3.5 fill-green-600 text-green-600" />
              {restaurant.avgRating.toFixed(1)} average from {restaurant.totalReviews}{' '}
              {restaurant.totalReviews === 1 ? 'review' : 'reviews'}
            </span>
          )}
        </div>

        {reviews.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center">
            <Star className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-gray-600">No reviews yet</p>
            <p className="text-xs text-gray-400 mt-1">
              Be the first to rate this restaurant after your order is delivered.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((review) => (
              <article
                key={review._id}
                className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-gray-900">
                      {review.customer?.name || 'Foodsy Customer'}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      {new Date(review.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-amber-50 border border-amber-200">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-3.5 h-3.5 ${
                          star <= review.rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-gray-200'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                {review.comment && (
                  <p className="text-sm text-gray-600 mt-3 leading-relaxed">
                    {review.comment}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Sticky Bottom Cart Bar */}
      {canPlaceOrders && itemCount > 0 && (
        <div className="sticky bottom-4 mt-8 z-30">
          <div className="bg-orange-600 text-white rounded-2xl px-5 py-3.5 shadow-lg flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <ShoppingBag className="w-5 h-5 shrink-0" />
              <div className="text-sm truncate">
                <span className="font-semibold">
                  {itemCount} {itemCount === 1 ? 'item' : 'items'}
                </span>
                <span className="mx-1.5 opacity-75">•</span>
                <span className="font-bold">₹{subtotal}</span>
                {cartRestaurant?.name && (
                  <span className="hidden sm:inline opacity-85 ml-2 text-xs">
                    from {cartRestaurant.name}
                  </span>
                )}
              </div>
            </div>
            <Link
              to="/cart"
              className="px-4 py-2 rounded-xl bg-white text-orange-600 text-xs font-bold hover:bg-orange-50 transition-colors shrink-0"
            >
              View Cart
            </Link>
          </div>
        </div>
      )}

      {/* Single-Restaurant Cart Conflict Modal */}
      {conflictPrompt && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-100">
            <h3 className="text-lg font-bold text-gray-900">Replace cart item?</h3>
            <p className="text-sm text-gray-600 mt-2">
              Your cart currently has items from{' '}
              <span className="font-semibold text-gray-900">
                {conflictPrompt.currentRestaurant?.name || 'another restaurant'}
              </span>
              . Clear your cart and add{' '}
              <span className="font-semibold text-gray-900">{conflictPrompt.item.name}</span>{' '}
              from <span className="font-semibold text-gray-900">{restaurant.name}</span>?
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConflictPrompt(null)}
                className="px-4 py-2 rounded-xl text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors cursor-pointer"
              >
                Keep Current Cart
              </button>
              <button
                type="button"
                onClick={handleConfirmReplaceCart}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-orange-600 hover:bg-orange-700 transition-colors cursor-pointer"
              >
                Clear &amp; Add
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
