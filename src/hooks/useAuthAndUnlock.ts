import { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isFirebaseConfigured,
  OperationType,
} from '../lib/firebase.ts';

export interface AuthAndUnlockState {
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  authError: string | null;
  coldCasesUnlocked: boolean;
  verifyingCheckout: boolean;
  justUnlocked: boolean;
  clearAuthError: () => void;
  clearVerifyingCheckout: () => void;
  signInWithGoogle: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

export function useAuthAndUnlock(): AuthAndUnlockState {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(!isFirebaseConfigured);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [coldCasesUnlocked, setColdCasesUnlocked] = useState<boolean>(false);
  const [justUnlocked, setJustUnlocked] = useState<boolean>(false);

  const [verifyingCheckout, setVerifyingCheckout] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('checkout') === 'success';
  });

  const verifyingRef = useRef<boolean>(verifyingCheckout);
  verifyingRef.current = verifyingCheckout;

  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setColdCasesUnlocked(false);
        setJustUnlocked(false);
      }
    });

    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid || !db) {
      setColdCasesUnlocked(false);
      return;
    }

    const userDocPath = `users/${uid}`;
    const userRef = doc(db, 'users', uid);

    const unsubscribe = onSnapshot(
      userRef,
      (snapshot) => {
        const unlocked = snapshot.exists() && snapshot.data()?.coldCasesUnlocked === true;
        setColdCasesUnlocked((prevUnlocked) => {
          if (unlocked && !prevUnlocked && verifyingRef.current) {
            setJustUnlocked(true);
          }
          return unlocked;
        });

        if (unlocked) {
          setVerifyingCheckout(false);
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            if (url.searchParams.has('checkout')) {
              url.searchParams.delete('checkout');
              const cleanSearch = url.searchParams.toString();
              const cleanUrl = cleanSearch ? `${url.pathname}?${cleanSearch}` : url.pathname;
              window.history.replaceState({}, '', cleanUrl);
            }
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, userDocPath);
      }
    );

    return unsubscribe;
  }, [authReady, uid]);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    if (!auth || !googleProvider) {
      setAuthError('Sign-in is not configured for this environment yet.');
      return null;
    }

    setAuthBusy(true);
    setAuthError(null);

    try {
      const cred = await signInWithPopup(auth, googleProvider);
      return cred.user;
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return null;
      }
      if (code === 'auth/popup-blocked') {
        setAuthError('Your browser blocked the sign-in window. Please allow popups and try again.');
        return null;
      }
      setAuthError('Could not complete Google Sign-In. Please try again.');
      return null;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async (): Promise<void> => {
    if (!auth) return;
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOut(auth);
      setColdCasesUnlocked(false);
      setJustUnlocked(false);
    } catch {
      setAuthError('Could not sign out right now. Please try again.');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const getIdToken = useCallback(async (): Promise<string | null> => {
    if (!auth?.currentUser) return null;
    try {
      return await auth.currentUser.getIdToken();
    } catch {
      return null;
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);
  const clearVerifyingCheckout = useCallback(() => {
    setVerifyingCheckout(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('checkout')) {
        url.searchParams.delete('checkout');
        const cleanSearch = url.searchParams.toString();
        const cleanUrl = cleanSearch ? `${url.pathname}?${cleanSearch}` : url.pathname;
        window.history.replaceState({}, '', cleanUrl);
      }
    }
  }, []);

  return {
    user,
    authReady,
    authBusy,
    authError,
    coldCasesUnlocked,
    verifyingCheckout,
    justUnlocked,
    clearAuthError,
    clearVerifyingCheckout,
    signInWithGoogle,
    signOutUser,
    getIdToken,
  };
}
