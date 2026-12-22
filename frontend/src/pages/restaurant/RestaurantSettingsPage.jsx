import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Loader2, Plus, Store, AlertCircle } from 'lucide-react';
import { createRestaurant, fetchMyRestaurants, updateRestaurant } from '../../api/api';
import { useFirebase } from '../../context/FirebaseContext';
import LocationPicker from '../../components/common/LocationPicker';
import { toApiCoords, toLeafletPos } from '../../utils/geo';

const UPI_ID_REGEX = /^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z]{2,64}$/;

const EMPTY_FORM = {
  name: '',
  address: '',
  location: null,
  upiId: '',
  cuisines: '',
  prepTimeMins: '30',
  description: '',
  image: '',
  isOpen: true,
};

function toFormState(restaurant) {
  if (!restaurant) return EMPTY_FORM;
  return {
    name: restaurant.name || '',
    address: restaurant.address || '',
    location: toApiCoords(toLeafletPos(restaurant.location)),
    upiId: restaurant.upiId || '',
    cuisines: Array.isArray(restaurant.cuisines) ? restaurant.cuisines.join(', ') : '',
    prepTimeMins: String(restaurant.prepTimeMins || 30),
    description: restaurant.description || '',
    image: restaurant.image || '',
    isOpen: Boolean(restaurant.isOpen),
  };
}

export default function RestaurantSettingsPage() {
  const { refreshFirebaseAuth } = useFirebase();
  const [restaurants, setRestaurants] = useState([]);
  const [selectedId, setSelectedId] = useState('new');
  const [form, setForm] = useState(EMPTY_FORM);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingOpen, setTogglingOpen] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const loadRestaurants = useCallback(async (preferredId = null) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyRestaurants();
      const list = data.restaurants || [];
      setRestaurants(list);

      if (list.length === 0) {
        setSelectedId('new');
        setForm(EMPTY_FORM);
      } else {
        const target =
          (preferredId && list.find((r) => r._id === preferredId)) || list[0];
        setSelectedId(target._id);
        setForm(toFormState(target));
      }
    } catch (err) {
      setError(err.message || 'Failed to load restaurant settings');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRestaurants();
  }, [loadRestaurants]);

  const selectedRestaurant = restaurants.find((r) => r._id === selectedId) || null;
  const isCreating = selectedId === 'new';

  const handleLocationChange = useCallback((coords, addressInfo) => {
    setForm((prev) => {
      const next = { ...prev, location: coords };
      if (addressInfo) {
        const formatted =
          addressInfo.displayName ||
          [addressInfo.street, addressInfo.city, addressInfo.pincode]
            .filter(Boolean)
            .join(', ');
        if (formatted) {
          next.address = formatted;
        }
      }
      return next;
    });
  }, []);

  const handleSelectRestaurant = (id) => {
    setError(null);
    setSuccessMsg(null);
    setSelectedId(id);
    if (id === 'new') {
      setForm(EMPTY_FORM);
    } else {
      const found = restaurants.find((r) => r._id === id);
      setForm(toFormState(found));
    }
  };

  const handleQuickToggleOpen = async () => {
    if (!selectedRestaurant) return;
    setError(null);
    setSuccessMsg(null);
    setTogglingOpen(true);
    try {
      const nextOpen = !selectedRestaurant.isOpen;
      const data = await updateRestaurant(selectedRestaurant._id, { isOpen: nextOpen });
      const updated = data.restaurant;
      setRestaurants((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
      setForm((prev) => ({ ...prev, isOpen: updated.isOpen }));
      setSuccessMsg(
        updated.isOpen
          ? `${updated.name} is now Open for orders.`
          : `${updated.name} is now Closed.`
      );
    } catch (err) {
      setError(err.message || 'Failed to toggle open status');
    } finally {
      setTogglingOpen(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!form.name.trim() || !form.address.trim()) {
      setError('Restaurant name and address are required.');
      return;
    }

    const cleanUpiId = form.upiId.trim().toLowerCase();
    if (!cleanUpiId || !UPI_ID_REGEX.test(cleanUpiId)) {
      setError('Please enter a valid UPI ID (e.g. restaurant@okhdfcbank).');
      return;
    }

    const parsedPrepTime = Number(form.prepTimeMins);
    if (!Number.isFinite(parsedPrepTime) || parsedPrepTime < 1) {
      setError('Preparation time must be at least 1 minute.');
      return;
    }

    const payload = {
      name: form.name.trim(),
      address: form.address.trim(),
      ...(form.location
        ? { location: form.location }
        : !isCreating
        ? { location: null }
        : {}),
      upiId: cleanUpiId,
      cuisines: form.cuisines
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean),
      prepTimeMins: Math.round(parsedPrepTime),
      description: form.description.trim(),
      image: form.image.trim(),
      isOpen: form.isOpen,
    };

    setSaving(true);
    try {
      if (isCreating) {
        const data = await createRestaurant(payload);
        const created = data.restaurant;
        setRestaurants((prev) => [...prev, created]);
        setSelectedId(created._id);
        setForm(toFormState(created));
        refreshFirebaseAuth();
        setSuccessMsg('Restaurant profile created! It will go live once approved by an admin.');
      } else {
        const data = await updateRestaurant(selectedRestaurant._id, payload);
        const updated = data.restaurant;
        setRestaurants((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
        setForm(toFormState(updated));
        setSuccessMsg('Restaurant settings saved successfully.');
      }
    } catch (err) {
      setError(err.message || 'Failed to save restaurant settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-16 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-orange-600 mx-auto" />
        <p className="text-sm text-gray-500 mt-2">Loading restaurant settings...</p>
      </main>
    );
  }

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Restaurant Settings</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Manage your restaurant profile, cuisines, preparation time, and open status.
          </p>
        </div>

        {restaurants.length > 0 && !isCreating && (
          <button
            type="button"
            onClick={() => handleSelectRestaurant('new')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Another Restaurant</span>
          </button>
        )}
      </div>

      {restaurants.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-2">
          {restaurants.map((rest) => (
            <button
              key={rest._id}
              type="button"
              onClick={() => handleSelectRestaurant(rest._id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                selectedId === rest._id
                  ? 'bg-orange-600 text-white border-orange-600'
                  : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
              }`}
            >
              <Store className="w-4 h-4" />
              <span>{rest.name}</span>
            </button>
          ))}
        </div>
      )}

      {selectedRestaurant && (
        <div className="bg-white border border-gray-200 rounded-2xl p-5 mb-6 flex flex-wrap items-center justify-between gap-4 shadow-sm">
          <div className="flex flex-wrap items-center gap-3">
            {selectedRestaurant.isApproved ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-green-50 text-green-700 border border-green-200">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approved & Live</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                <Clock className="w-3.5 h-3.5" />
                <span>Pending Admin Approval</span>
              </span>
            )}

            <span
              className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold border ${
                selectedRestaurant.isOpen
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-red-50 text-red-700 border-red-200'
              }`}
            >
              {selectedRestaurant.isOpen ? 'Currently Open' : 'Currently Closed'}
            </span>
          </div>

          <button
            type="button"
            disabled={togglingOpen}
            onClick={handleQuickToggleOpen}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
              selectedRestaurant.isOpen
                ? 'bg-red-50 text-red-700 border border-red-200 hover:bg-red-100'
                : 'bg-emerald-600 text-white hover:bg-emerald-700'
            }`}
          >
            {togglingOpen
              ? 'Updating...'
              : selectedRestaurant.isOpen
              ? 'Close Restaurant Temporarily'
              : 'Reopen Restaurant'}
          </button>
        </div>
      )}

      {selectedRestaurant && !selectedRestaurant.upiId && (
        <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            UPI ID not set. Customers cannot pay via UPI QR until you add your merchant UPI ID below.
          </span>
        </div>
      )}

      {error && (
        <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="mb-5 p-3.5 rounded-xl bg-green-50 border border-green-200 text-sm text-green-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-5"
      >
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <h2 className="text-lg font-bold text-gray-900">
            {isCreating ? 'Create Restaurant Profile' : `Edit ${selectedRestaurant?.name}`}
          </h2>
          {isCreating && restaurants.length > 0 && (
            <button
              type="button"
              onClick={() => handleSelectRestaurant(restaurants[0]._id)}
              className="text-xs font-semibold text-gray-500 hover:text-gray-800 cursor-pointer"
            >
              Cancel New
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Restaurant Name *
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="e.g. Spice Route Kitchen"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Avg Prep Time (minutes) *
            </label>
            <input
              type="number"
              min="1"
              value={form.prepTimeMins}
              onChange={(e) => setForm((prev) => ({ ...prev, prepTimeMins: e.target.value }))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Street Address *
          </label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
            placeholder="e.g. 12th Main, Indiranagar, Bengaluru"
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
            required
          />
        </div>

        <LocationPicker
          value={form.location}
          onChange={handleLocationChange}
          label="Pin Restaurant Location on Map (Optional)"
        />

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Merchant UPI ID (for receiving payments) *
          </label>
          <input
            type="text"
            value={form.upiId}
            onChange={(e) => setForm((prev) => ({ ...prev, upiId: e.target.value }))}
            placeholder="e.g. spiceroute@okhdfcbank"
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-orange-400"
            required
          />
          <p className="text-xs text-gray-500 mt-1">
            Customer UPI QR payments will be sent directly to this UPI ID.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Cuisines (comma-separated)
          </label>
          <input
            type="text"
            value={form.cuisines}
            onChange={(e) => setForm((prev) => ({ ...prev, cuisines: e.target.value }))}
            placeholder="North Indian, Biryani, Mughlai"
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">Description</label>
          <textarea
            rows={3}
            value={form.description}
            onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="Tell customers about your specialties..."
            className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Cover Image URL
          </label>
          <input
            type="url"
            value={form.image}
            onChange={(e) => setForm((prev) => ({ ...prev, image: e.target.value }))}
            placeholder="https://..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
          />
          {form.image && (
            <img
              src={form.image}
              alt="Restaurant preview"
              className="mt-3 w-full max-w-xs h-36 object-cover rounded-xl border border-gray-200"
            />
          )}
        </div>

        <label className="inline-flex items-center gap-2 text-sm font-medium text-gray-700 cursor-pointer">
          <input
            type="checkbox"
            checked={form.isOpen}
            onChange={(e) => setForm((prev) => ({ ...prev, isOpen: e.target.checked }))}
            className="w-4 h-4 accent-orange-600 rounded"
          />
          <span>Accepting orders (Open)</span>
        </label>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {saving
              ? 'Saving...'
              : isCreating
              ? 'Create Restaurant'
              : 'Save Settings'}
          </button>
        </div>
      </form>
    </main>
  );
}
