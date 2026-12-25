import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { createEmptyDatabase } from '../db/defaults';
import { KitchenRepository } from '../db/repository';
import { createStorageAdapter } from '../db/storage';
import { translate, type TranslationKey } from '../i18n';
import { applyAppearanceToDocument } from '../services/appearance';
import { createLocalUser, hasPermission, verifyUserPin } from '../services/auth';
import { playNotificationSound } from '../services/sound';
import type { KitchenDatabase, KitchenIdentity, Language, PageId, Permission, Role, User } from '../types';

export type { PageId };

interface AppContextValue {
  ready: boolean;
  startupError: string | null;
  retryStartup: () => void;
  storageKind: 'indexeddb' | 'sqlite';
  db: KitchenDatabase;
  repo: KitchenRepository | null;
  currentUser: User | null;
  page: PageId;
  cameFromMenu: boolean;
  setPage: (p: PageId, opts?: { fromMenu?: boolean }) => void;
  toast: string;
  notify: (msg: string) => void;
  lang: Language;
  t: (key: TranslationKey) => string;
  activeIdentity: KitchenIdentity;
  can: (perm: Permission) => boolean;
  loginWithPin: (userId: string, pin: string) => Promise<boolean>;
  setupOwner: (name: string, pin: string) => Promise<void>;
  redeemInvitation: (
    code: string,
    name: string,
    pin: string
  ) => Promise<{ ok: true } | { ok: false; error: string }>;
  logout: () => void;
  refreshState: (next: KitchenDatabase) => void;
}

const AppContext = createContext<AppContextValue | null>(null);
const PAGE_IDS: PageId[] = [
  'dashboard', 'inventory', 'recipes', 'procurement', 'production', 'finance', 'safety',
  'team', 'reports', 'menu', 'settings', 'about', 'support', 'feedback', 'privacy', 'terms',
];

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [startupError, setStartupError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [storageKind, setStorageKind] = useState<'indexeddb' | 'sqlite'>('indexeddb');
  const [db, setDb] = useState<KitchenDatabase>(createEmptyDatabase);
  const [repo, setRepo] = useState<KitchenRepository | null>(null);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [page, setPageState] = useState<PageId>('dashboard');
  const pageRef = useRef(page);
  const [cameFromMenu, setCameFromMenu] = useState(false);
  const [toast, setToast] = useState('');

  const setPage = (nextPage: PageId, opts?: { fromMenu?: boolean }) => {
    const fromMenu = Boolean(opts?.fromMenu);
    setCameFromMenu(fromMenu);
    setPageState((prev) => {
      if (prev !== nextPage && typeof window !== 'undefined' && window.history?.pushState) {
        window.history.pushState({ page: nextPage, fromMenu }, '', `#${nextPage}`);
      }
      return nextPage;
    });
  };

  useEffect(() => {
    pageRef.current = page;
  }, [page]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = (e: PopStateEvent) => {
      const state = e.state as { page?: PageId; fromMenu?: boolean } | null;
      if (state?.page) {
        setPageState(state.page);
        setCameFromMenu(Boolean(state.fromMenu));
      } else {
        const hashPage = window.location.hash.slice(1) as PageId;
        if (PAGE_IDS.includes(hashPage)) setPageState(hashPage);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Capacitor forwards Android system back and gesture back here. Use browser history
  // first so the same previous-page behavior works on desktop and Android WebView.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let active = true;
    let listener: { remove: () => Promise<void> } | undefined;
    void CapacitorApp.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack && window.history.length > 1) {
        window.history.back();
        return;
      }
      if (pageRef.current !== 'dashboard') {
        window.history.replaceState({ page: 'dashboard' }, '', '#dashboard');
        setCameFromMenu(false);
        setPageState('dashboard');
        return;
      }
      void CapacitorApp.exitApp();
    }).then((handle) => {
      if (active) listener = handle;
      else void handle.remove();
    });
    return () => {
      active = false;
      if (listener) void listener.remove();
    };
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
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
      } catch (err) {
        if (!alive) return;
        setStartupError(
          err instanceof Error ? err.message : 'Penyimpanan lokal tidak dapat dibuka.'
        );
        setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [loadAttempt]);

  const retryStartup = () => {
    setStartupError(null);
    setReady(false);
    setRepo(null);
    setCurrentUser(null);
    setLoadAttempt((n) => n + 1);
  };

  useEffect(() => {
    applyAppearanceToDocument(db.appearance);
  }, [db.appearance]);

  const lang: Language = db.appearance.language === 'en' ? 'en' : 'id';
  const t = (key: TranslationKey) => translate(lang, key);

  const activeOrg =
    (db.organizations || []).find((o) => o.id === db.activeOrganizationId) ||
    db.organization;
  const activeIdentity: KitchenIdentity = activeOrg?.identity || {
    name: activeOrg?.name || db.appearance.kitchenName || 'Kitchen Ledger',
  };

  const notify = (msg: string) => {
    setToast(msg);
    if (db.notificationPrefs?.enabled !== false) {
      playNotificationSound(db.notificationPrefs?.sound || 'chime');
    }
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
    if (db.users.length > 0) throw new Error('Akun Owner sudah tersedia');
    const owner = await createLocalUser(name, 'owner', pin);
    const next = await repo.upsertUser(owner, owner);
    setDb(next);
    setCurrentUser(owner);
    sessionStorage.setItem('kl_user_id', owner.id);
  };

  const redeemInvitation = async (
    code: string,
    name: string,
    pin: string
  ): Promise<{ ok: true } | { ok: false; error: string }> => {
    if (!repo) return { ok: false, error: 'Penyimpanan belum siap' };
    try {
      const { next, user } = await repo.redeemInvitation(code, name, pin);
      setDb(next);
      setCurrentUser(user);
      sessionStorage.setItem('kl_user_id', user.id);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal menukar kode undangan',
      };
    }
  };

  const logout = () => {
    setCurrentUser(null);
    sessionStorage.removeItem('kl_user_id');
  };

  return (
    <AppContext.Provider
      value={{
        ready,
        startupError,
        retryStartup,
        storageKind,
        db,
        repo,
        currentUser,
        page,
        cameFromMenu,
        setPage,
        toast,
        notify,
        lang,
        t,
        activeIdentity,
        can,
        loginWithPin,
        setupOwner,
        redeemInvitation,
        logout,
        refreshState,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

// oxlint-disable-next-line react/only-export-components
export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
