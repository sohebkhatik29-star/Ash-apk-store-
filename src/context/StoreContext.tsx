import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { auth, testFirestoreConnection } from '../lib/firebase';
import {
  checkUserIsAdmin,
  fetchCategories,
  fetchPublishedApps,
} from '../lib/db';
import { AppListing, Category } from '../types/marketplace';

interface StoreContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  apps: AppListing[];
  categories: Category[];
  loadingCatalog: boolean;
  catalogError: string | null;
  refreshCatalog: () => Promise<void>;
  logoutAdmin: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue>({
  user: null,
  authReady: false,
  isAdmin: false,
  apps: [],
  categories: [],
  loadingCatalog: true,
  catalogError: null,
  refreshCatalog: async () => {},
  logoutAdmin: async () => {},
});

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [apps, setApps] = useState<AppListing[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const refreshCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    setCatalogError(null);
    try {
      const [loadedApps, loadedCategories] = await Promise.all([
        fetchPublishedApps(),
        fetchCategories(),
      ]);
      setApps(loadedApps);
      setCategories(loadedCategories);
    } catch (err) {
      setCatalogError(
        err instanceof Error ? err.message : 'Unable to load marketplace catalog from Firestore.'
      );
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    testFirestoreConnection();
    refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        const adminOk = await checkUserIsAdmin(
          nextUser.uid,
          nextUser.email,
          nextUser.emailVerified
        );
        setIsAdmin(adminOk);
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const logoutAdmin = useCallback(async () => {
    await signOut(auth);
    setIsAdmin(false);
  }, []);

  return (
    <StoreContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        apps,
        categories,
        loadingCatalog,
        catalogError,
        refreshCatalog,
        logoutAdmin,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  return useContext(StoreContext);
}
