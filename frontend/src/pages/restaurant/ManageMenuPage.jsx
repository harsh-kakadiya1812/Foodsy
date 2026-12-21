import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Loader2,
  Pencil,
  Plus,
  Store,
  Trash2,
  Utensils,
} from 'lucide-react';
import {
  createMenuItem,
  deleteMenuItem,
  fetchMyMenu,
  fetchMyRestaurants,
  updateMenuItem,
} from '../../api/api';
import MenuForm from '../../components/restaurant/MenuForm';

export default function ManageMenuPage() {
  const [restaurants, setRestaurants] = useState([]);
  const [selectedRestaurantId, setSelectedRestaurantId] = useState('');
  const [menuItems, setMenuItems] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');

  const [loadingRestaurants, setLoadingRestaurants] = useState(true);
  const [loadingMenu, setLoadingMenu] = useState(false);
  const [error, setError] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [savingItem, setSavingItem] = useState(false);
  const [formError, setFormError] = useState(null);

  const [togglingId, setTogglingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    let active = true;
    const loadRestaurants = async () => {
      setLoadingRestaurants(true);
      setError(null);
      try {
        const data = await fetchMyRestaurants();
        if (!active) return;
        const list = data.restaurants || [];
        setRestaurants(list);
        if (list.length > 0) {
          setSelectedRestaurantId(list[0]._id);
        }
      } catch (err) {
        if (active) setError(err.message || 'Failed to load your restaurants');
      } finally {
        if (active) setLoadingRestaurants(false);
      }
    };
    loadRestaurants();
    return () => {
      active = false;
    };
  }, []);

  const loadMenu = useCallback(async (restaurantId) => {
    if (!restaurantId) return;
    setLoadingMenu(true);
    setError(null);
    try {
      const data = await fetchMyMenu(restaurantId);
      setMenuItems(data.menuItems || []);
      setSelectedCategory('All');
    } catch (err) {
      setError(err.message || 'Failed to load menu items');
    } finally {
      setLoadingMenu(false);
    }
  }, []);

  useEffect(() => {
    if (selectedRestaurantId) {
      loadMenu(selectedRestaurantId);
    }
  }, [selectedRestaurantId, loadMenu]);

  const categories = useMemo(() => {
    const unique = new Set(menuItems.map((item) => item.category || 'Main Course'));
    return ['All', ...Array.from(unique)];
  }, [menuItems]);

  const filteredItems = useMemo(() => {
    if (selectedCategory === 'All') return menuItems;
    return menuItems.filter((item) => (item.category || 'Main Course') === selectedCategory);
  }, [menuItems, selectedCategory]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormError(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setFormError(null);
    setFormOpen(true);
  };

  const handleFormSubmit = async (payload) => {
    setSavingItem(true);
    setFormError(null);
    try {
      if (editingItem) {
        const data = await updateMenuItem(editingItem._id, payload);
        setMenuItems((prev) =>
          prev.map((item) => (item._id === editingItem._id ? data.menuItem : item))
        );
      } else {
        const data = await createMenuItem(selectedRestaurantId, payload);
        setMenuItems((prev) => [...prev, data.menuItem]);
      }
      setFormOpen(false);
      setEditingItem(null);
    } catch (err) {
      setFormError(err.message || 'Failed to save menu item');
    } finally {
      setSavingItem(false);
    }
  };

  const handleToggleAvailability = async (item) => {
    setError(null);
    setTogglingId(item._id);
    try {
      const data = await updateMenuItem(item._id, { isAvailable: !item.isAvailable });
      setMenuItems((prev) =>
        prev.map((i) => (i._id === item._id ? data.menuItem : i))
      );
    } catch (err) {
      setError(err.message || 'Failed to update item availability');
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteItem = async (itemId) => {
    setError(null);
    setDeletingId(itemId);
    try {
      await deleteMenuItem(itemId);
      setMenuItems((prev) => prev.filter((i) => i._id !== itemId));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(err.message || 'Failed to delete menu item');
    } finally {
      setDeletingId(null);
    }
  };

  if (loadingRestaurants) {
    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-16 text-center">
        <Loader2 className="w-8 h-8 animate-spin text-orange-600 mx-auto" />
        <p className="text-sm text-gray-500 mt-2">Loading your menu...</p>
      </main>
    );
  }

  if (restaurants.length === 0) {
    return (
      <main className="max-w-xl mx-auto px-4 py-16 text-center">
        <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm">
          <Store className="w-12 h-12 text-orange-500 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-gray-900">No Restaurant Found</h1>
          <p className="text-sm text-gray-500 mt-1.5">
            Create your restaurant profile first before adding menu items.
          </p>
          <Link
            to="/restaurant/settings"
            className="inline-block mt-5 px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors"
          >
            Set Up Restaurant
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Manage Menu</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Add dishes, edit prices, or toggle item availability in real time.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Dish</span>
        </button>
      </div>

      {restaurants.length > 1 && (
        <div className="mb-5 flex flex-wrap items-center gap-2">
          {restaurants.map((rest) => (
            <button
              key={rest._id}
              type="button"
              onClick={() => setSelectedRestaurantId(rest._id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                selectedRestaurantId === rest._id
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

      {error && (
        <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {categories.length > 1 && (
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-gray-900 text-white border-gray-900'
                  : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {loadingMenu ? (
        <div className="py-14 text-center">
          <Loader2 className="w-7 h-7 animate-spin text-orange-600 mx-auto" />
          <p className="text-sm text-gray-500 mt-2">Loading menu items...</p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center">
          <Utensils className="w-10 h-10 text-gray-300 mx-auto mb-3" />
          <h2 className="text-lg font-semibold text-gray-900">No menu items yet</h2>
          <p className="text-sm text-gray-500 mt-1">
            Add your first dish so customers can start ordering.
          </p>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add First Dish</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map((item) => (
            <div
              key={item._id}
              className={`bg-white border border-gray-200 rounded-2xl p-4 flex flex-col justify-between gap-4 shadow-sm ${
                item.isAvailable ? '' : 'opacity-75 bg-gray-50'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1.5">
                    <span
                      title={item.isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
                      className={`inline-flex items-center justify-center w-4 h-4 rounded-sm border ${
                        item.isVeg ? 'border-green-600' : 'border-red-600'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${
                          item.isVeg ? 'bg-green-600' : 'bg-red-600'
                        }`}
                      />
                    </span>
                    <span className="text-[11px] font-medium text-gray-600 bg-gray-100 px-2 py-0.5 rounded-full">
                      {item.category}
                    </span>
                  </div>
                  <h3 className="font-semibold text-gray-900 text-base leading-snug">
                    {item.name}
                  </h3>
                  <p className="text-sm font-bold text-gray-900 mt-1">₹{item.price}</p>
                  {item.description && (
                    <p className="text-xs text-gray-500 mt-1.5 line-clamp-2">
                      {item.description}
                    </p>
                  )}
                </div>

                {item.image ? (
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-20 h-20 rounded-xl object-cover border border-gray-100 shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-xl bg-orange-50 text-orange-300 flex items-center justify-center border border-orange-100 shrink-0">
                    <Utensils className="w-6 h-6" />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  disabled={togglingId === item._id}
                  onClick={() => handleToggleAvailability(item)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
                    item.isAvailable
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                      : 'bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200'
                  }`}
                >
                  {togglingId === item._id
                    ? 'Updating...'
                    : item.isAvailable
                    ? 'Available'
                    : 'Unavailable'}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(item)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>

                  {confirmDeleteId === item._id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={deletingId === item._id}
                        onClick={() => handleDeleteItem(item._id)}
                        className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                      >
                        {deletingId === item._id ? 'Deleting...' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 rounded-lg text-xs font-medium text-gray-500 hover:bg-gray-100 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item._id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {formOpen && (
        <MenuForm
          initialItem={editingItem}
          onSubmit={handleFormSubmit}
          onCancel={() => {
            setFormOpen(false);
            setEditingItem(null);
          }}
          saving={savingItem}
          error={formError}
        />
      )}
    </main>
  );
}
