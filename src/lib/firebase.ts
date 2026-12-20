import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
  path: string | null,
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
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Koneksi Firestore sedang offline. Periksa konfigurasi Firebase.');
    }
  }
}

export async function signInWithGoogle() {
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (err) {
    const code = (err as { code?: string })?.code || '';
    const isTopWindow = typeof window !== 'undefined' && window.self === window.top;
    if (isTopWindow && (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function consumeRedirectSignIn() {
  return getRedirectResult(auth);
}

export async function signOutUser() {
  return firebaseSignOut(auth);
}

export function getFriendlyErrorMessage(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const raw = err instanceof Error ? err.message : String(err);

  if (code === 'auth/unauthorized-domain' || raw.includes('unauthorized-domain')) {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'domain ini';
    return `Domain "${host}" belum diizinkan di Firebase Authentication. Tambahkan ke menu Authorized domains di Firebase Console.`;
  }
  if (code === 'auth/popup-blocked' || raw.includes('popup-blocked')) {
    return 'Popup login diblokir oleh browser. Izinkan popup lalu coba lagi.';
  }
  if (code === 'auth/popup-closed-by-user' || raw.includes('popup-closed-by-user')) {
    return 'Login dibatalkan sebelum selesai.';
  }
  if (code === 'auth/cancelled-popup-request' || raw.includes('cancelled-popup-request')) {
    return 'Permintaan login sebelumnya dibatalkan. Silakan coba klik sekali lagi.';
  }
  if (code === 'auth/operation-not-allowed' || raw.includes('operation-not-allowed')) {
    return 'Metode login Google belum diaktifkan di Firebase Console.';
  }
  if (code === 'auth/invalid-api-key' || raw.includes('API_KEY_HTTP_REFERRER_BLOCKED')) {
    return 'API key Firebase dibatasi untuk domain ini. Periksa HTTP referrers di Google Cloud Console.';
  }
  if (raw.includes('Quota exceeded')) {
    return 'Kuota harian database tercapai. Silakan coba kembali besok setelah reset.';
  }
  if (raw.includes('network-request-failed') || raw.includes('offline')) {
    return 'Koneksi internet terputus. Periksa jaringan Anda lalu coba lagi.';
  }
  if (raw.includes('Missing or insufficient permissions') || raw.includes('PERMISSION_DENIED')) {
    return 'Akses ditolak. Pastikan akun alumni Anda sudah terverifikasi atau hubungi Admin LAPUS.';
  }
  return 'Terjadi kendala saat memproses permintaan. Silakan coba lagi.';
}
