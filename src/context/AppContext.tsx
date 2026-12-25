import React, { createContext, useContext, useEffect, useState } from 'react';
import { createEmptyDatabase } from '../db/defaults';
import { KitchenRepository } from '../db/repository';
import { createStorageAdapter } from '../db/storage';
import { applyAppearanceToDocument } from '../services/appearance';
import { createLocalUser, hasPermission, verifyUserPin } from '../services/auth';
import type { KitchenDatabase, Permission, Role, User } from '../types';

export type PageId =
  | 'dashboard'
  | 'inventory'
  | 'recipes'
  | 'procurement'
  | 'production'
  | 'finance'
  | 'safety'
  | 'team'
  | 'reports'
  | 'settings';

interface AppContextValue {
  ready: boolean;
  storageKind: 'indexeddb' | 'sqlite';
  db: KitchenDatabase;
  repo: KitchenRepository | null;
  currentUser: User | null;
  page: PageId;
  setPage: (p: PageId) => void;
  toast: string;
  notify: (msg: string) => void;
  can: (perm: Permission) => boolean;
  loginWithPin: (userId: string, pin: string) => Promise<boolean>;
  setupOwner: (name: string, pin: string) => Promise<void>;
  logout: () => void;
  refreshState: (next: KitchenDatabase) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [storageKind, setStorageKind] = useState<'indexeddb' | 'sqlite'>('indexeddb');
  const [db, setDb] = useState<KitchenDatabase>(createEmptyDatabase);
  const [repo, setRepo] = useState<KitchenRepository | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [page, setPage] = useState<PageId>('dashboard');
  const [toast, setToast] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      const adapter = await createStorageAdapter();
      const loaded = await adapter.load();
      if (!alive) return;
      const repository = new KitchenRepository(adapter, loaded);
      setStorageKind(adapter.kind);
      setRepo(repository);
      setDb(loaded);
      applyAppearanceToDocument(loaded.appearance);

      const savedUserId = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('kl_user_id') : null;
      if (savedUserId) {
        const found = loaded.users.find((u) => u.id === savedUserId && u.active) || null;
        setCurrentUser(found);
      }
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    applyAppearanceToDocument(db.appearance);
  }, [db.appearance]);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2800);
  };

  const refreshState = (next: KitchenDatabase) => {
    setDb(next);
  };

  const can = (perm: Permission) => {
    const role: Role | undefined = currentUser?.role;
    return hasPermission(role, perm);
  };

  const loginWithPin = async (userId: string, pin: string): Promise<boolean> => {
    const target = db.users.find((u) => u.id === userId && u.active);
    if (!target) return false;
    const ok = await verifyUserPin(target, pin);
    if (ok) {
      setCurrentUser(target);
      sessionStorage.setItem('kl_user_id', target.id);
    }
    return ok;
  };

  const setupOwner = async (name: string, pin: string): Promise<void> => {
    if (!repo) return;
    const owner = await createLocalUser(name, 'owner', pin);
    const next = await repo.upsertUser(owner, owner);
    setDb(next);
    setCurrentUser(owner);
    sessionStorage.setItem('kl_user_id', owner.id);
  };

  const logout = () => {
    setCurrentUser(null);
    sessionStorage.removeItem('kl_user_id');
  };

  return (
    <AppContext.Provider
      value={{
        ready,
        storageKind,
        db,
        repo,
        currentUser,
        page,
        setPage,
        toast,
        notify,
        can,
        loginWithPin,
        setupOwner,
        logout,
        refreshState,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
