import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Crosshair,
  Loader2,
  MapPin,
  Search,
  SlidersHorizontal,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { fetchRestaurants } from '../../api/api';
import { useAuth } from '../../context/AuthContext';
import RestaurantCard from '../../components/customer/RestaurantCard';
import LocationPicker from '../../components/common/LocationPicker';
import { getCurrentPosition, toApiCoords, toLeafletPos } from '../../utils/geo';

const STORAGE_KEY = 'foodsy_browse_location';

const RANGE_OPTIONS = [
  { value: '3', label: '3 km' },
  { value: '5', label: '5 km' },
  { value: '10', label: '10 km' },
  { value: 'ALL', label: 'All' },
];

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

function loadSavedBrowseLocation() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      Number.isFinite(Number(parsed.lat)) &&
      Number.isFinite(Number(parsed.lng))
    ) {
      return {
        lat: Number(parsed.lat),
        lng: Number(parsed.lng),
        label: parsed.label ? String(parsed.label) : 'Selected Area',
      };
    }
  } catch {
    // Ignore malformed localStorage entries
  }
  return null;
}

export default function HomePage() {
  const { user } = useAuth();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedCuisine, setSelectedCuisine] = useState('All');
  const [vegOnly, setVegOnly] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);
  const [sortBy, setSortBy] = useState('rating');

  const [browseLocation, setBrowseLocation] = useState(() => loadSavedBrowseLocation());
  const [maxDistanceKm, setMaxDistanceKm] = useState('ALL');
  const [rangeMeta, setRangeMeta] = useState(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState(null);
  const [showLocationModal, setShowLocationModal] = useState(false);
  const [draftLocation, setDraftLocation] = useState(null);
  const [draftLabel, setDraftLabel] = useState('');

  const [restaurants, setRestaurants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const pinnedAddresses = useMemo(
    () =>
      (user?.addresses || []).filter(
        (addr) => Array.isArray(addr.location?.coordinates) && addr.location.coordinates.length === 2
      ),
    [user?.addresses]
  );

  const applyBrowseLocation = useCallback((nextLocation) => {
    setLocationError(null);
    setBrowseLocation(nextLocation);
    if (nextLocation) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextLocation));
      } catch {
        // Ignore storage quota errors
      }
      setSortBy('nearest');
    } else {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
      setMaxDistanceKm('ALL');
      setSortBy((prev) => (prev === 'nearest' ? 'rating' : prev));
    }
  }, []);

  const handleUseMyLocation = async () => {
    setLocationError(null);
    setLocating(true);
    try {
      const coords = await getCurrentPosition();
      applyBrowseLocation({
        lat: Number(coords.lat.toFixed(6)),
        lng: Number(coords.lng.toFixed(6)),
        label: 'Current Location',
      });
    } catch (err) {
      setLocationError(err.message || 'Unable to detect your location.');
    } finally {
      setLocating(false);
    }
  };

  const openMapPicker = () => {
    setLocationError(null);
    setDraftLocation(
      browseLocation ? { lat: browseLocation.lat, lng: browseLocation.lng } : null
    );
    setDraftLabel(browseLocation?.label || '');
    setShowLocationModal(true);
  };

  const handleDraftLocationChange = useCallback((coords, addressInfo) => {
    setDraftLocation(coords);
    if (addressInfo) {
      const label = [addressInfo.street, addressInfo.city].filter(Boolean).join(', ');
      if (label) {
        setDraftLabel(label);
      }
    }
  }, []);

  const confirmMapLocation = () => {
    if (!draftLocation) {
      setShowLocationModal(false);
      return;
    }
    applyBrowseLocation({
      lat: draftLocation.lat,
      lng: draftLocation.lng,
      label: draftLabel.trim() || 'Pinned Location',
    });
    setShowLocationModal(false);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const effectiveSort = sortBy === 'nearest' && !browseLocation ? 'rating' : sortBy;

  const loadRestaurants = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { sort: effectiveSort };
      if (debouncedSearch) params.search = debouncedSearch;
      if (selectedCuisine !== 'All') params.cuisine = selectedCuisine;
      if (vegOnly) params.veg = 'true';
      if (openOnly) params.isOpen = 'true';
      if (browseLocation) {
        params.lat = browseLocation.lat;
        params.lng = browseLocation.lng;
        if (maxDistanceKm !== 'ALL') {
          params.maxDistanceKm = maxDistanceKm;
        }
      }

      const data = await fetchRestaurants(params);
      setRestaurants(data.restaurants || []);
      setRangeMeta(data.meta || null);
    } catch (err) {
      setError(err.message || 'Failed to load restaurants');
    } finally {
      setLoading(false);
    }
  }, [
    debouncedSearch,
    selectedCuisine,
    vegOnly,
    openOnly,
    effectiveSort,
    browseLocation,
    maxDistanceKm,
  ]);

  useEffect(() => {
    loadRestaurants();
  }, [loadRestaurants]);

  const hasActiveFilters =
    Boolean(debouncedSearch) ||
    selectedCuisine !== 'All' ||
    vegOnly ||
    openOnly ||
    maxDistanceKm !== 'ALL';

  const clearFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedCuisine('All');
    setVegOnly(false);
    setOpenOnly(false);
    setMaxDistanceKm('ALL');
    setSortBy(browseLocation ? 'nearest' : 'rating');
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

      {/* Delivery Area Bar */}
      <section className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm mb-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">
                Delivery Area
              </p>
              <p className="text-sm font-semibold text-gray-900 truncate">
                {browseLocation
                  ? browseLocation.label
                  : 'Choose your area to see distance & nearby restaurants'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleUseMyLocation}
              disabled={locating}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 border border-orange-200 text-xs font-semibold text-orange-700 hover:bg-orange-100 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {locating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Crosshair className="w-3.5 h-3.5" />
              )}
              <span>{locating ? 'Detecting...' : 'Use My Location'}</span>
            </button>

            <button
              type="button"
              onClick={openMapPicker}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-gray-500" />
              <span>Pick on Map</span>
            </button>

            {browseLocation && (
              <button
                type="button"
                onClick={() => applyBrowseLocation(null)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium text-gray-500 hover:text-gray-800 hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>
        </div>

        {(pinnedAddresses.length > 0 || browseLocation) && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
            {pinnedAddresses.length > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium text-gray-400">Saved:</span>
                {pinnedAddresses.map((addr) => {
                  const coords = toApiCoords(toLeafletPos(addr.location));
                  if (!coords) return null;
                  const label = `${addr.label} (${addr.city})`;
                  const isActive =
                    browseLocation &&
                    Math.abs(browseLocation.lat - coords.lat) < 0.0001 &&
                    Math.abs(browseLocation.lng - coords.lng) < 0.0001;
                  return (
                    <button
                      key={addr._id}
                      type="button"
                      onClick={() =>
                        applyBrowseLocation({
                          lat: coords.lat,
                          lng: coords.lng,
                          label,
                        })
                      }
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-orange-600 text-white border-orange-600'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-orange-300'
                      }`}
                    >
                      {addr.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span />
            )}

            {browseLocation && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-gray-400 mr-1">Range:</span>
                {RANGE_OPTIONS.map((opt) => {
                  const active = maxDistanceKm === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setMaxDistanceKm(opt.value)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-gray-900 text-white border-gray-900'
                          : 'bg-white text-gray-700 border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {locationError && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            {locationError}
          </p>
        )}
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
              value={effectiveSort}
              onChange={(e) => setSortBy(e.target.value)}
              className="text-xs font-semibold text-gray-800 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-orange-400"
            >
              {browseLocation && <option value="nearest">Nearest First</option>}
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
          {rangeMeta?.filteredOutByRange > 0 && maxDistanceKm !== 'ALL' ? (
            <>
              <h2 className="text-base font-semibold text-gray-900">
                No restaurants within {maxDistanceKm} km
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                There {rangeMeta.filteredOutByRange === 1 ? 'is' : 'are'}{' '}
                {rangeMeta.filteredOutByRange} matching restaurant
                {rangeMeta.filteredOutByRange === 1 ? '' : 's'} further away.
              </p>
              <button
                type="button"
                onClick={() => setMaxDistanceKm('ALL')}
                className="mt-4 px-4 py-2 rounded-lg bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 transition-colors cursor-pointer"
              >
                Show All Restaurants
              </button>
            </>
          ) : (
            <>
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
            </>
          )}
        </div>
      ) : (
        <>
          <p className="text-xs font-medium text-gray-500 mb-4">
            Showing {restaurants.length} restaurant{restaurants.length === 1 ? '' : 's'}
            {browseLocation && maxDistanceKm !== 'ALL' ? ` within ${maxDistanceKm} km` : ''}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {restaurants.map((restaurant) => (
              <RestaurantCard key={restaurant._id} restaurant={restaurant} />
            ))}
          </div>
        </>
      )}

      {/* Map Picker Modal */}
      {showLocationModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="location-modal-title"
        >
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 id="location-modal-title" className="text-base font-bold text-gray-900">
                Choose Delivery Location
              </h2>
              <button
                type="button"
                onClick={() => setShowLocationModal(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <LocationPicker
              value={draftLocation}
              onChange={handleDraftLocationChange}
              label="Drag or click on map to choose your area"
              heightClass="h-64"
            />

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => setShowLocationModal(false)}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!draftLocation}
                onClick={confirmMapLocation}
                className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 disabled:opacity-50 cursor-pointer"
              >
                Apply Location
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
