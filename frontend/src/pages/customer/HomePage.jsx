import { useCallback, useEffect, useState } from 'react';
import { Loader2, Search, SlidersHorizontal, UtensilsCrossed, X } from 'lucide-react';
import { fetchRestaurants } from '../../api/api';
import RestaurantCard from '../../components/customer/RestaurantCard';

const CUISINE_OPTIONS = [
  'All',
  'North Indian',
  'Biryani',
  'Italian',
  'Pizza',
  'Healthy',
  'Salads',
  'Beverages',
];

export default function HomePage() {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState('All');
  const [vegOnly, setVegOnly] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);
  const [sortBy, setSortBy] = useState('rating');

  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadRestaurants = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { sort: sortBy };
      if (debouncedSearch) params.search = debouncedSearch;
      if (selectedCuisine !== 'All') params.cuisine = selectedCuisine;
      if (vegOnly) params.veg = 'true';
      if (openOnly) params.isOpen = 'true';

      const data = await fetchRestaurants(params);
      setRestaurants(data.restaurants || []);
    } catch (err) {
      setError(err.message || 'Failed to load restaurants');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, selectedCuisine, vegOnly, openOnly, sortBy]);

  useEffect(() => {
    loadRestaurants();
  }, [loadRestaurants]);

  const hasActiveFilters =
    Boolean(debouncedSearch) || selectedCuisine !== 'All' || vegOnly || openOnly;

  const clearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedCuisine('All');
    setVegOnly(false);
    setOpenOnly(false);
    setSortBy('rating');
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      {/* Hero / Search Header */}
      <section className="bg-gradient-to-r from-orange-500 to-amber-500 rounded-2xl p-6 sm:p-8 text-white shadow-sm mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          Craving something delicious?
        </h1>
        <p className="text-orange-50 text-sm sm:text-base mt-1">
          Discover top-rated restaurants and fresh meals delivered to your door.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setDebouncedSearch(searchInput.trim());
          }}
          className="mt-5 relative max-w-xl"
        >
          <Search className="w-5 h-5 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search for restaurants or cuisines (e.g., Pizza, Biryani)..."
            className="w-full pl-11 pr-10 py-3 rounded-xl bg-white text-gray-900 placeholder-gray-400 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-300"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>
      </section>

      {/* Filters & Sort */}
      <section className="flex flex-col gap-4 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setVegOnly((prev) => !prev)}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                vegOnly
                  ? 'bg-green-50 border-green-600 text-green-700'
                  : 'bg-white border-gray-200 text-gray-700 hover:border-gray-300'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-green-600" />
              Veg Options
            </button>

            <button
              type="button"
              onClick={() => setOpenOnly((prev) => !prev)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                openOnly
                  ? 'bg-orange-50 border-orange-500 text-orange-700'
                  : 'bg-white border-gray-200 text-gray-700 hover:border-gray-300'
              }`}
            >
              Open Now
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-3 py-1.5 rounded-full text-xs font-medium text-gray-500 hover:text-gray-800 underline cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-gray-400" />
            <label htmlFor="sort-select" className="text-xs font-medium text-gray-500">
              Sort by:
            </label>
            <select
              id="sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="text-xs font-semibold text-gray-800 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-orange-400"
            >
              <option value="rating">Top Rated</option>
              <option value="prepTime">Fastest Delivery</option>
              <option value="newest">Newest</option>
            </select>
          </div>
        </div>

        {/* Cuisine Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {CUISINE_OPTIONS.map((cuisine) => {
            const active = selectedCuisine === cuisine;
            return (
              <button
                key={cuisine}
                type="button"
                onClick={() => setSelectedCuisine(cuisine)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer ${
                  active
                    ? 'bg-gray-900 text-white border-gray-900'
                    : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                }`}
              >
                {cuisine}
              </button>
            );
          })}
        </div>
      </section>

      {/* Results */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-gray-500">
          <Loader2 className="w-8 h-8 animate-spin text-orange-500 mb-3" />
          <p className="text-sm font-medium">Loading restaurants...</p>
        </div>
      ) : error ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center max-w-md mx-auto my-12">
          <p className="text-sm font-semibold text-red-700">{error}</p>
          <button
            type="button"
            onClick={loadRestaurants}
            className="mt-3 px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors cursor-pointer"
          >
            Try Again
          </button>
        </div>
      ) : restaurants.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center max-w-md mx-auto my-12">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-orange-50 text-orange-500 mb-3">
            <UtensilsCrossed className="w-6 h-6" />
          </div>
          <h2 className="text-base font-semibold text-gray-900">No restaurants found</h2>
          <p className="text-sm text-gray-500 mt-1">
            Try adjusting your search or clearing your active filters.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-4 px-4 py-2 rounded-lg bg-orange-500 text-white text-xs font-semibold hover:bg-orange-600 transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="text-xs font-medium text-gray-500 mb-4">
            Showing {restaurants.length} restaurant{restaurants.length === 1 ? '' : 's'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {restaurants.map((restaurant) => (
              <RestaurantCard key={restaurant._id} restaurant={restaurant} />
            ))}
          </div>
        </>
      )}
    </main>
  );
}
