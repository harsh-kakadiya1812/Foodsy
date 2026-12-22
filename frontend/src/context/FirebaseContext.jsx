import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { signInWithCustomToken, signOut } from 'firebase/auth';
import {
  firebaseAuth,
  firestoreDb,
  isFirebaseClientConfigured,
} from '../config/firebase';
import { fetchFirebaseToken } from '../api/api';
import { useAuth } from './AuthContext';

const FirebaseContext = createContext({
  db: null,
  isFirebaseReady: false,
  firebaseRestaurantIds: [],
  refreshFirebaseAuth: async () => {},
});

export function FirebaseProvider({ children }) {
  const { user, token, isAuthenticated } = useAuth();
  const [isFirebaseReady, setIsFirebaseReady] = useState(false);
  const [firebaseRestaurantIds, setFirebaseRestaurantIds] = useState([]);

  const syncFirebaseSession = useCallback(async () => {
    if (!isFirebaseClientConfigured || !firebaseAuth || !token || !isAuthenticated) {
      return;
    }

    try {
      const data = await fetchFirebaseToken();
      if (!data?.token) {
        setIsFirebaseReady(false);
        return;
      }
      await signInWithCustomToken(firebaseAuth, data.token);
      setFirebaseRestaurantIds(Array.isArray(data.restaurantIds) ? data.restaurantIds : []);
      setIsFirebaseReady(true);
    } catch (error) {
      console.warn('Firebase real-time auth unavailable, using fallback polling:', error.message);
      setIsFirebaseReady(false);
    }
  }, [token, isAuthenticated]);

  useEffect(() => {
    if (!isFirebaseClientConfigured || !firebaseAuth) {
      return undefined;
    }

    let cancelled = false;

    if (!token || !isAuthenticated || !user?._id) {
      signOut(firebaseAuth).catch(() => {});
      setIsFirebaseReady(false);
      setFirebaseRestaurantIds([]);
      return undefined;
    }

    (async () => {
      try {
        const data = await fetchFirebaseToken();
        if (cancelled) return;
        if (!data?.token) {
          setIsFirebaseReady(false);
          return;
        }
        await signInWithCustomToken(firebaseAuth, data.token);
        if (cancelled) return;
        setFirebaseRestaurantIds(Array.isArray(data.restaurantIds) ? data.restaurantIds : []);
        setIsFirebaseReady(true);
      } catch (error) {
        if (!cancelled) {
          console.warn('Firebase real-time auth unavailable, using fallback polling:', error.message);
          setIsFirebaseReady(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token, isAuthenticated, user?._id]);

  return (
    <FirebaseContext.Provider
      value={{
        db: firestoreDb,
        isFirebaseReady,
        firebaseRestaurantIds,
        refreshFirebaseAuth: syncFirebaseSession,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase() {
  return useContext(FirebaseContext);
}
