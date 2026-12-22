import { useCallback, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  Pencil,
  Plus,
  Star,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { addAddress, deleteAddress, updateAddress, updateProfile } from '../../api/api';
import { useAuth } from '../../context/AuthContext';
import LocationPicker from '../../components/common/LocationPicker';
import { toApiCoords, toLeafletPos } from '../../utils/geo';

const EMPTY_ADDRESS_FORM = {
  label: 'Home',
  street: '',
  city: '',
  pincode: '',
  isDefault: false,
  location: null,
};

export default function ProfilePage() {
  const { user, updateUser } = useAuth();

  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const [profileSuccess, setProfileSuccess] = useState(null);

  const [addressFormOpen, setAddressFormOpen] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [addressForm, setAddressForm] = useState(EMPTY_ADDRESS_FORM);
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressError, setAddressError] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [busyAddressId, setBusyAddressId] = useState(null);

  const savedAddresses = user?.addresses || [];

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    if (!name.trim()) {
      setProfileError('Name cannot be empty.');
      return;
    }
    if (!/^\d{10}$/.test(phone.trim())) {
      setProfileError('Phone number must be exactly 10 digits.');
      return;
    }

    setSavingProfile(true);
    try {
      const data = await updateProfile({ name: name.trim(), phone: phone.trim() });
      updateUser(data.user);
      setProfileSuccess('Profile updated successfully.');
    } catch (err) {
      setProfileError(err.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const openAddAddress = () => {
    setEditingAddressId(null);
    setAddressForm({ ...EMPTY_ADDRESS_FORM, isDefault: savedAddresses.length === 0 });
    setAddressError(null);
    setAddressFormOpen(true);
  };

  const openEditAddress = (addr) => {
    setEditingAddressId(addr._id);
    setAddressForm({
      label: addr.label || '',
      street: addr.street || '',
      city: addr.city || '',
      pincode: addr.pincode || '',
      isDefault: Boolean(addr.isDefault),
      location: toApiCoords(toLeafletPos(addr.location)),
    });
    setAddressError(null);
    setAddressFormOpen(true);
  };

  const handleLocationChange = useCallback((coords, addressInfo) => {
    setAddressForm((prev) => ({
      ...prev,
      location: coords,
      ...(addressInfo?.street ? { street: addressInfo.street } : {}),
      ...(addressInfo?.city ? { city: addressInfo.city } : {}),
      ...(addressInfo?.pincode ? { pincode: addressInfo.pincode } : {}),
    }));
  }, []);

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    setAddressError(null);

    if (
      !addressForm.label.trim() ||
      !addressForm.street.trim() ||
      !addressForm.city.trim() ||
      !addressForm.pincode.trim()
    ) {
      setAddressError('Please fill in label, street, city, and pincode.');
      return;
    }
    if (!/^\d{6}$/.test(addressForm.pincode.trim())) {
      setAddressError('Pincode must be a valid 6-digit number.');
      return;
    }

    setSavingAddress(true);
    try {
      const payload = {
        label: addressForm.label.trim(),
        street: addressForm.street.trim(),
        city: addressForm.city.trim(),
        pincode: addressForm.pincode.trim(),
        isDefault: addressForm.isDefault,
        ...(addressForm.location
          ? { location: addressForm.location }
          : editingAddressId
          ? { location: null }
          : {}),
      };
      const data = editingAddressId
        ? await updateAddress(editingAddressId, payload)
        : await addAddress(payload);
      updateUser(data.user);
      setAddressFormOpen(false);
      setEditingAddressId(null);
    } catch (err) {
      setAddressError(err.message || 'Failed to save address');
    } finally {
      setSavingAddress(false);
    }
  };

  const handleSetDefault = async (addressId) => {
    setAddressError(null);
    setBusyAddressId(addressId);
    try {
      const data = await updateAddress(addressId, { isDefault: true });
      updateUser(data.user);
    } catch (err) {
      setAddressError(err.message || 'Failed to update default address');
    } finally {
      setBusyAddressId(null);
    }
  };

  const handleDeleteAddress = async (addressId) => {
    setAddressError(null);
    setBusyAddressId(addressId);
    try {
      const data = await deleteAddress(addressId);
      updateUser(data.user);
      setConfirmDeleteId(null);
    } catch (err) {
      setAddressError(err.message || 'Failed to delete address');
    } finally {
      setBusyAddressId(null);
    }
  };

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">My Profile</h1>
        <p className="text-sm text-gray-500 mt-0.5">
          Manage your account details and saved delivery addresses.
        </p>
      </div>

      {/* Account Details */}
      <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
          <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
            <UserIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-gray-900">Account Information</h2>
            <p className="text-xs text-gray-500">
              {user?.email} • <span className="font-semibold">{user?.role}</span>
            </p>
          </div>
        </div>

        {profileError && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{profileError}</span>
          </div>
        )}

        {profileSuccess && (
          <div className="mt-4 p-3 rounded-xl bg-green-50 border border-green-200 text-xs font-medium text-green-700 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{profileSuccess}</span>
          </div>
        )}

        <form onSubmit={handleSaveProfile} className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Phone Number (10 digits)
            </label>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
              required
            />
          </div>

          <div className="sm:col-span-2 flex justify-end pt-1">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </section>

      {/* Saved Addresses */}
      <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900">Saved Delivery Addresses</h2>
              <p className="text-xs text-gray-500">
                Available for quick selection during checkout.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openAddAddress}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Address</span>
          </button>
        </div>

        {addressError && !addressFormOpen && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{addressError}</span>
          </div>
        )}

        {addressFormOpen && (
          <form
            onSubmit={handleSaveAddress}
            className="mt-5 p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900">
                {editingAddressId ? 'Edit Address' : 'Add New Address'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setAddressFormOpen(false);
                  setEditingAddressId(null);
                }}
                className="text-xs font-semibold text-gray-500 hover:text-gray-800 cursor-pointer"
              >
                Cancel
              </button>
            </div>

            {addressError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {addressError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Label *</label>
                <input
                  type="text"
                  value={addressForm.label}
                  onChange={(e) =>
                    setAddressForm((prev) => ({ ...prev, label: e.target.value }))
                  }
                  placeholder="Home / Office"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Pincode (6 digits) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={addressForm.pincode}
                  onChange={(e) =>
                    setAddressForm((prev) => ({
                      ...prev,
                      pincode: e.target.value.replace(/\D/g, '').slice(0, 6),
                    }))
                  }
                  placeholder="560038"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Street / Flat / Landmark *
                </label>
                <input
                  type="text"
                  value={addressForm.street}
                  onChange={(e) =>
                    setAddressForm((prev) => ({ ...prev, street: e.target.value }))
                  }
                  placeholder="42 MG Road, Indiranagar"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">City *</label>
                <input
                  type="text"
                  value={addressForm.city}
                  onChange={(e) =>
                    setAddressForm((prev) => ({ ...prev, city: e.target.value }))
                  }
                  placeholder="Bengaluru"
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  required
                />
              </div>
            </div>

            <LocationPicker
              value={addressForm.location}
              onChange={handleLocationChange}
              label="Pin Delivery Location (Optional)"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={addressForm.isDefault}
                  onChange={(e) =>
                    setAddressForm((prev) => ({ ...prev, isDefault: e.target.checked }))
                  }
                  className="w-4 h-4 accent-orange-600 rounded"
                />
                <span>Set as default delivery address</span>
              </label>

              <button
                type="submit"
                disabled={savingAddress}
                className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {savingAddress
                  ? 'Saving...'
                  : editingAddressId
                  ? 'Update Address'
                  : 'Save Address'}
              </button>
            </div>
          </form>
        )}

        {savedAddresses.length === 0 ? (
          <div className="py-10 text-center text-sm text-gray-500">
            No saved addresses yet. Add one so checkout is faster!
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            {savedAddresses.map((addr) => (
              <div
                key={addr._id}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                  addr.isDefault ? 'border-orange-300 bg-orange-50/40' : 'border-gray-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-bold text-sm text-gray-900">{addr.label}</span>
                    <div className="flex items-center gap-1.5">
                      {addr.location?.coordinates?.length === 2 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <MapPin className="w-2.5 h-2.5" />
                          <span>Pin saved</span>
                        </span>
                      )}
                      {addr.isDefault && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-orange-100 text-orange-700">
                          <Star className="w-3 h-3 fill-current" />
                          <span>Default</span>
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-gray-600">
                    {addr.street}, {addr.city} - {addr.pincode}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
                  {!addr.isDefault ? (
                    <button
                      type="button"
                      disabled={busyAddressId === addr._id}
                      onClick={() => handleSetDefault(addr._id)}
                      className="text-xs font-semibold text-orange-600 hover:text-orange-700 disabled:opacity-50 cursor-pointer"
                    >
                      Set as Default
                    </button>
                  ) : (
                    <span className="text-[11px] text-gray-400">Primary checkout address</span>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditAddress(addr)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </button>

                    {confirmDeleteId === addr._id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busyAddressId === addr._id}
                          onClick={() => handleDeleteAddress(addr._id)}
                          className="px-2 py-1 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 rounded-lg text-xs text-gray-500 hover:bg-gray-100 cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(addr._id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-red-200 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
