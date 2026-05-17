import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { authApi, coupleApi, ApiError } from '@/services/api';
import { secureStorage } from '@/utils/secureStore';
import { useGameStore } from '@/store/useGameStore';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * 'loading'         → checking SecureStore, splash active
 * 'unauthenticated' → no token
 * 'waiting'         → has token + couple_id but couple is still incomplete
 *                     (created the base, invite code sent, waiting for partner)
 * 'authenticated'   → token + couple_id AND couple has both members
 */
export type AuthStatus =
  | 'loading'
  | 'unauthenticated'
  | 'waiting'
  | 'authenticated';

interface AuthContextValue {
  status: AuthStatus;
  token: string | null;
  userId: string | null;
  coupleId: string | null;
  inviteCode: string | null;
  /** Creates an anonymous user + couple and moves to 'waiting'. */
  createBase: () => Promise<void>;
  /** Joins an existing couple by invite code and moves to 'authenticated'. */
  joinBase: (code: string) => Promise<void>;
  /** Called by the waiting screen when polling confirms the partner joined. */
  onPartnerJoined: () => Promise<void>;
  signOut: () => Promise<void>;
}

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const AuthContext = createContext<AuthContextValue | null>(null);

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status,     setStatus]     = useState<AuthStatus>('loading');
  const [token,      setToken]      = useState<string | null>(null);
  const [userId,     setUserId]     = useState<string | null>(null);
  const [coupleId,   setCoupleId]   = useState<string | null>(null);
  const [inviteCode, setInviteCode] = useState<string | null>(null);

  const initialize = useGameStore((s) => s.initialize);
  const resetStore = useGameStore((s) => s.reset);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  // ── Session restoration ──────────────────────────────────────────────────

  useEffect(() => {
    SplashScreen.preventAutoHideAsync().catch(() => {});
    restoreSession();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function restoreSession() {
    try {
      const saved = await secureStorage.loadAll();

      if (!saved.token || !saved.userId || !saved.coupleId) {
        if (mountedRef.current) setStatus('unauthenticated');
        return;
      }

      if (mountedRef.current) {
        setToken(saved.token);
        setUserId(saved.userId);
        setCoupleId(saved.coupleId);
        initialize(saved.coupleId, saved.userId);
      }

      if (saved.inviteCode) {
        // Was in 'waiting' — check live if partner already joined.
        if (mountedRef.current) setInviteCode(saved.inviteCode);
        try {
          const couple = await coupleApi.getMyCouple(saved.token);
          if (!mountedRef.current) return;
          if (couple.userBId) {
            // Partner joined while we were offline — go straight to game.
            await secureStorage.clearInviteCode();
            setInviteCode(null);
            setStatus('authenticated');
          } else {
            setStatus('waiting');
          }
        } catch {
          // Network error — stay in 'waiting', user can retry on the screen.
          if (mountedRef.current) setStatus('waiting');
        }
      } else {
        if (mountedRef.current) setStatus('authenticated');
      }
    } catch {
      if (mountedRef.current) setStatus('unauthenticated');
    } finally {
      SplashScreen.hideAsync().catch(() => {});
    }
  }

  // ── createBase ───────────────────────────────────────────────────────────

  const createBase = useCallback(async () => {
    const result = await authApi.createBase();

    await secureStorage.saveSession(
      result.token,
      result.userId,
      result.coupleId,
      result.inviteCode,
    );

    if (!mountedRef.current) return;
    setToken(result.token);
    setUserId(result.userId);
    setCoupleId(result.coupleId);
    setInviteCode(result.inviteCode);
    initialize(result.coupleId, result.userId);
    setStatus('waiting');
  }, [initialize]);

  // ── joinBase ─────────────────────────────────────────────────────────────

  const joinBase = useCallback(async (code: string) => {
    const result = await authApi.joinBase(code.toUpperCase().trim());

    await secureStorage.saveSession(
      result.token,
      result.userId,
      result.coupleId,
      // No invite code — this user joined, doesn't need to share.
    );

    if (!mountedRef.current) return;
    setToken(result.token);
    setUserId(result.userId);
    setCoupleId(result.coupleId);
    setInviteCode(null);
    initialize(result.coupleId, result.userId);
    setStatus('authenticated');
  }, [initialize]);

  // ── onPartnerJoined ──────────────────────────────────────────────────────

  // Called by the waiting screen's polling loop when it confirms the partner
  // connected. Clears the invite code from storage and unblocks the game.
  const onPartnerJoined = useCallback(async () => {
    await secureStorage.clearInviteCode();
    if (!mountedRef.current) return;
    setInviteCode(null);
    setStatus('authenticated');
  }, []);

  // ── signOut ─────────────────────────────────────────────────────────────

  const signOut = useCallback(async () => {
    await secureStorage.clearSession();
    resetStore();
    if (!mountedRef.current) return;
    setToken(null);
    setUserId(null);
    setCoupleId(null);
    setInviteCode(null);
    setStatus('unauthenticated');
  }, [resetStore]);

  // ── Value ────────────────────────────────────────────────────────────────

  const value: AuthContextValue = {
    status, token, userId, coupleId, inviteCode,
    createBase, joinBase, onPartnerJoined, signOut,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within <AuthProvider>');
  return ctx;
}
