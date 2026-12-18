import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Loader2, MapPin, Search, Star, UtensilsCrossed } from 'lucide-react';
import { fetchRestaurantById } from '../../api/api';
import MenuItemCard from '../../components/customer/MenuItemCard';

export default function RestaurantPage() {
  const { id } = useParams();

  const [restaurant, setRestaurant] = useState(null);
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [vegOnly, setVegOnly] = useState(false);
  const [menuSearch, setMenuSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  const loadRestaurant = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchRestaurantById(id);
      setRestaurant(data.restaurant);
      setMenuItems(data.menuItems || []);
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
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </main>
  );
}
