import { useCallback, useEffect, useRef, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useFirebase } from '../context/FirebaseContext';
import { computeBearing, haversineDistanceKm } from '../utils/geo';

const MIN_SEND_INTERVAL_MS = 8000;
const MIN_DISTANCE_KM = 0.015; // 15 meters
const SIMULATION_INTERVAL_MS = 3000;
const SIMULATION_STEPS = 14;

function normalizeBearing(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return null;
  }
  const normalized = Math.round(((Number(value) % 360) + 360) % 360);
  return normalized === 360 ? 0 : normalized;
}

function normalizeAccuracy(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return null;
  }
  return Math.max(0, Math.round(Number(value)));
}

/**
 * Publishes live driver coordinates directly to Firestore `driverLocations/{orderId}`
 * with zero Express backend hits during delivery.
 *
 * Supports:
 * - Real browser GPS (`startGps`) using navigator.geolocation.watchPosition, throttled.
 * - Demo simulation (`startSimulation`) interpolating restaurant -> customer every 3s.
 */
export function useDriverLocationBroadcast({
  orderId,
  orderStatus,
  restaurantPos,
  customerPos,
}) {
  const { db, isFirebaseReady } = useFirebase();
  const [mode, setMode] = useState('off'); // 'off' | 'gps' | 'sim'
  const [error, setError] = useState(null);
  const [lastSentAt, setLastSentAt] = useState(null);

  const watchIdRef = useRef(null);
  const simTimerRef = useRef(null);
  const lastSentAtRef = useRef(0);
  const lastPosRef = useRef(null);

  const clearHandles = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (simTimerRef.current !== null) {
      clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    clearHandles();
    setMode('off');
  }, [clearHandles]);

  const pushLocation = useCallback(
    async ({ lat, lng, bearing = null, accuracy = null, isSimulated = false }) => {
      if (!db || !isFirebaseReady || !orderId) return;

      const docRef = doc(db, 'driverLocations', orderId);
      await setDoc(
        docRef,
        {
          lat: Number(lat),
          lng: Number(lng),
          bearing: normalizeBearing(bearing),
          accuracy: normalizeAccuracy(accuracy),
          isSimulated: Boolean(isSimulated),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      const now = Date.now();
      lastSentAtRef.current = now;
      lastPosRef.current = [Number(lat), Number(lng)];
      setLastSentAt(now);
    },
    [db, isFirebaseReady, orderId]
  );

  const startGps = useCallback(() => {
    stop();
    setError(null);

    if (!db || !isFirebaseReady) {
      setError('Live tracking requires Firebase to be connected.');
      return;
    }
    if (!orderId || orderStatus !== 'PICKED_UP') {
      setError('Live location can only be shared while the order is out for delivery.');
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setError('Geolocation is not supported by your browser.');
      return;
    }

    lastSentAtRef.current = 0;
    lastPosRef.current = null;
    setMode('gps');

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (position) => {
        const nextPos = [position.coords.latitude, position.coords.longitude];
        const elapsed = Date.now() - lastSentAtRef.current;
        const movedKm = lastPosRef.current
          ? haversineDistanceKm(lastPosRef.current, nextPos)
          : Infinity;

        if (lastSentAtRef.current > 0 && elapsed < MIN_SEND_INTERVAL_MS && movedKm < MIN_DISTANCE_KM) {
          return;
        }

        const heading =
          position.coords.heading !== null && Number.isFinite(position.coords.heading)
            ? position.coords.heading
            : lastPosRef.current
            ? computeBearing(lastPosRef.current, nextPos)
            : null;

        try {
          await pushLocation({
            lat: nextPos[0],
            lng: nextPos[1],
            bearing: heading,
            accuracy: position.coords.accuracy,
            isSimulated: false,
          });
          setError(null);
        } catch (err) {
          console.warn('Firestore live location write failed:', err.message);
          setError('Unable to publish location update. Check your connection or permissions.');
        }
      },
      (geoErr) => {
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setError('Location permission denied. Allow access in your browser to share live GPS.');
          stop();
        } else if (geoErr.code === geoErr.POSITION_UNAVAILABLE) {
          setError('GPS signal unavailable. Retrying...');
        } else if (geoErr.code === geoErr.TIMEOUT) {
          setError('GPS request timed out. Retrying...');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 5000,
      }
    );
  }, [db, isFirebaseReady, orderId, orderStatus, pushLocation, stop]);

  const startSimulation = useCallback(() => {
    stop();
    setError(null);

    if (!db || !isFirebaseReady) {
      setError('Live tracking requires Firebase to be connected.');
      return;
    }
    if (!orderId || orderStatus !== 'PICKED_UP') {
      setError('Simulation is only available while the order is out for delivery.');
      return;
    }
    if (!restaurantPos || !customerPos) {
      setError('Both restaurant and customer map pins are required to simulate movement.');
      return;
    }

    const [startLat, startLng] = restaurantPos;
    const [endLat, endLng] = customerPos;
    let step = 0;

    setMode('sim');

    const emitStep = async () => {
      const progress = Math.min(step / SIMULATION_STEPS, 1);
      const lat = startLat + (endLat - startLat) * progress;
      const lng = startLng + (endLng - startLng) * progress;
      const bearing = computeBearing([lat, lng], customerPos);

      try {
        await pushLocation({
          lat,
          lng,
          bearing,
          accuracy: 8,
          isSimulated: true,
        });
        setError(null);
      } catch (err) {
        console.warn('Firestore simulated location write failed:', err.message);
        setError('Unable to publish simulated location. Verify Firestore rules are deployed.');
        stop();
        return;
      }

      if (progress >= 1) {
        stop();
      } else {
        step += 1;
      }
    };

    emitStep();
    simTimerRef.current = setInterval(emitStep, SIMULATION_INTERVAL_MS);
  }, [db, isFirebaseReady, orderId, orderStatus, restaurantPos, customerPos, pushLocation, stop]);

  useEffect(() => {
    if (orderStatus !== 'PICKED_UP') {
      clearHandles();
    }
  }, [orderStatus, clearHandles]);

  useEffect(() => {
    return () => {
      clearHandles();
    };
  }, [clearHandles]);

  const effectiveMode = orderStatus === 'PICKED_UP' ? mode : 'off';

  return {
    mode: effectiveMode,
    error,
    lastSentAt,
    canBroadcast: Boolean(db && isFirebaseReady && orderId && orderStatus === 'PICKED_UP'),
    canSimulate: Boolean(restaurantPos && customerPos),
    startGps,
    startSimulation,
    stop,
  };
}
