import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  type UserCredential,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export { getRedirectResult };

export function formatFirebaseAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const hostname =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : 'this domain';

  switch (code) {
    case 'auth/unauthorized-domain':
      return `Google Sign-In is blocked on "${hostname}". Open Firebase Console -> Authentication -> Settings -> Authorized domains and add "${hostname}".`;
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google Sign-In popup. Please allow popups for this site and click Continue again.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google Sign-In window was closed before completing login. Click Continue to try again.';
    case 'auth/network-request-failed':
      return 'Network error while reaching Google Sign-In. Please check your internet connection and retry.';
    case 'auth/operation-not-allowed':
      return 'Google Sign-In is not enabled in Firebase Authentication providers yet.';
    case 'auth/user-disabled':
      return 'This Google account has been disabled in Firebase Authentication.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with the same email under a different sign-in provider.';
    default:
      if (err instanceof Error && err.message) {
        if (err.message.includes('auth/unauthorized-domain')) {
          return `Google Sign-In is blocked on "${hostname}". Add "${hostname}" to Firebase Console -> Authentication -> Settings -> Authorized domains.`;
        }
        return err.message;
      }
      return 'Unable to complete Google Sign-In right now.';
  }
}

export async function signInWithGoogleSmart(
  pendingSignupDetails?: unknown
): Promise<{
  credential: UserCredential | null;
  redirected: boolean;
}> {
  try {
    const credential = await signInWithPopup(auth, googleProvider);
    return { credential, redirected: false };
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    const isTopWindow =
      typeof window !== 'undefined' && window.self === window.top;
    if (code === 'auth/popup-blocked' && isTopWindow) {
      if (pendingSignupDetails !== undefined) {
        try {
          window.sessionStorage.setItem(
            'alphorix_pending_signup',
            JSON.stringify(pendingSignupDetails)
          );
        } catch {
          // Non-fatal session storage error
        }
      }
      await signInWithRedirect(auth, googleProvider);
      return { credential: null, redirected: true };
    }
    throw err;
  }
}

export const BOOTSTRAP_ADMIN_EMAIL = 'alphorix.trade@gmail.com';
export const ADMIN_EMAILS = ['alphorix.trade@gmail.com'] as const;
export const MAX_ADMIN_DEVICES = 6;

export function isBootstrapAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return ADMIN_EMAILS.some((adminEmail) => adminEmail === normalized);
}

export function resolveFirebaseUserEmail(
  user: {
    email?: string | null;
    providerData?: Array<{ email?: string | null }>;
  } | null
): string {
  if (!user) return '';
  if (user.email && user.email.trim()) return user.email.trim();
  const providerEmail = user.providerData?.find((p) => p.email && p.email.trim())?.email;
  return providerEmail ? providerEmail.trim() : '';
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return false;
  }
}

void testConnection();
