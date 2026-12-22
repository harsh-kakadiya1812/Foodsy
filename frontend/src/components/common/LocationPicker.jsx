import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { Crosshair, Loader2, MapPin, X } from 'lucide-react';
import { reverseGeocode } from '../../api/api';
import { DEFAULT_MAP_CENTER, getCurrentPosition } from '../../utils/geo';

function createPinIcon() {
  return L.divIcon({
    className: 'foodsy-div-icon',
    html: `
      <div style="width:32px;height:32px;display:flex;align-items:center;justify-content:center;">
        <div style="width:26px;height:26px;border-radius:9999px;background:#ea580c;border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;">
          <div style="width:8px;height:8px;border-radius:9999px;background:#fff;"></div>
        </div>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

function MapClickHandler({ onSelect }) {
  useMapEvents({
    click(event) {
      onSelect(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

function MapCenterUpdater({ position }) {
  const map = useMap();
  const prevKeyRef = useRef('');

  useEffect(() => {
    if (!position) return;
    const key = `${position[0].toFixed(5)},${position[1].toFixed(5)}`;
    if (prevKeyRef.current === key) return;
    prevKeyRef.current = key;
    map.setView(position, Math.max(map.getZoom(), 15), { animate: true });
  }, [map, position]);

  return null;
}

/**
 * Reusable map pin picker with "Use My Current Location", draggable marker,
 * click-to-place, and debounced/on-demand reverse geocoding via /api/geo/reverse.
 *
 * Props:
 *  - value: { lat, lng } | null
 *  - onChange: (coords | null, addressInfo?) => void
 *  - heightClass?: string (default "h-60")
 *  - label?: string
 */
export default function LocationPicker({
  value = null,
  onChange,
  heightClass = 'h-60',
  label = 'Pin Location on Map (Optional)',
}) {
  const [locating, setLocating] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState(null);
  const [hint, setHint] = useState('');

  const pinIcon = useMemo(() => createPinIcon(), []);
  const markerPos =
    value && Number.isFinite(Number(value.lat)) && Number.isFinite(Number(value.lng))
      ? [Number(value.lat), Number(value.lng)]
      : null;
  const initialCenter = markerPos || DEFAULT_MAP_CENTER;

  const lookupAndEmit = useCallback(
    async (lat, lng) => {
      const nextCoords = {
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
      };
      onChange?.(nextCoords, null);
      setError(null);
      setResolving(true);
      setHint('');

      try {
        const address = await reverseGeocode(nextCoords.lat, nextCoords.lng);
        onChange?.(nextCoords, address);
        if (address?.displayName) {
          setHint(address.displayName);
        }
      } catch (err) {
        setError(err.message || 'Could not auto-fill address for this pin. You can still type it manually.');
      } finally {
        setResolving(false);
      }
    },
    [onChange]
  );

  const handleUseCurrentLocation = async () => {
    setError(null);
    setHint('');
    setLocating(true);

    try {
      const coords = await getCurrentPosition();
      await lookupAndEmit(coords.lat, coords.lng);
    } catch (err) {
      setError(err.message || 'Unable to detect your location.');
    } finally {
      setLocating(false);
    }
  };

  const handleClearPin = () => {
    setError(null);
    setHint('');
    onChange?.(null, null);
  };

  const markerEvents = useMemo(
    () => ({
      dragend(event) {
        const { lat, lng } = event.target.getLatLng();
        lookupAndEmit(lat, lng);
      },
    }),
    [lookupAndEmit]
  );

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-gray-700 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-orange-600" />
          <span>{label}</span>
        </span>

        <div className="flex items-center gap-2">
          {markerPos && (
            <button
              type="button"
              onClick={handleClearPin}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-[11px] font-medium text-gray-600 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <X className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={locating || resolving}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-50 border border-orange-200 text-xs font-semibold text-orange-700 hover:bg-orange-100 disabled:opacity-60 transition-colors cursor-pointer"
          >
            {locating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Crosshair className="w-3.5 h-3.5" />
            )}
            <span>{locating ? 'Detecting...' : 'Use My Location'}</span>
          </button>
        </div>
      </div>

      <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-gray-200 bg-gray-100 relative`}>
        <MapContainer
          center={initialCenter}
          zoom={markerPos ? 15 : 12}
          scrollWheelZoom={false}
          className="w-full h-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler onSelect={lookupAndEmit} />
          <MapCenterUpdater position={markerPos} />
          {markerPos && (
            <Marker
              position={markerPos}
              icon={pinIcon}
              draggable
              eventHandlers={markerEvents}
            />
          )}
        </MapContainer>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
        <span>
          {resolving
            ? 'Looking up street address...'
            : markerPos
            ? `Pin saved (${markerPos[0].toFixed(4)}, ${markerPos[1].toFixed(4)}) — drag or click map to adjust`
            : 'Click on the map or tap "Use My Location" to drop a pin.'}
        </span>
      </div>

      {hint && !error && (
        <p className="text-[11px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5 leading-snug">
          Detected: {hint}
        </p>
      )}

      {error && (
        <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 leading-snug">
          {error}
        </p>
      )}
    </div>
  );
}
