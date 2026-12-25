import { initializeApp } from 'firebase/app';
import {
  browserPopupRedirectResolver,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const configWithDbId = firebaseConfig as typeof firebaseConfig & {
  firestoreDatabaseId?: string;
};

const app = initializeApp(firebaseConfig);
const databaseId =
  configWithDbId.firestoreDatabaseId || 'ai-studio-e1a6984d-ea64-427d-8919-cf3a09c5d973';

export const db = getFirestore(app, databaseId);
export const auth = getAuth(app);

export const DRIVE_BACKUP_SCOPE = 'https://www.googleapis.com/auth/drive.file';
export const SCOPES = [DRIVE_BACKUP_SCOPE];

// Minimal provider for fast, reliable sign-in (avoids failing login due to Drive scope consent)
const basicGoogleProvider = new GoogleAuthProvider();
basicGoogleProvider.setCustomParameters({ prompt: 'select_account' });

// Drive backup provider requested incrementally only when using Google Drive Backup
const driveGoogleProvider = new GoogleAuthProvider();
SCOPES.forEach((scope) => driveGoogleProvider.addScope(scope));
driveGoogleProvider.setCustomParameters({ prompt: 'select_account' });

// Strict in-memory token cache (never persisted to localStorage or sessionStorage)
let isSigningIn = false;
let cachedDriveToken: string | null = null;

export function isCapacitorNative(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
  if (typeof win.Capacitor?.isNativePlatform === 'function') {
    return win.Capacitor.isNativePlatform();
  }
  return (
    window.location.protocol === 'capacitor:' ||
    (window.location.hostname === 'localhost' && /; wv\)/i.test(navigator.userAgent))
  );
}

export function mapAuthErrorToArabic(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';

  switch (code) {
    case 'auth/unauthorized-domain':
      return `النطاق الحالي (${host}) غير مضاف في النطاقات المسموحة داخل Firebase Authentication. أضف "${host}" في Authorized domains أو سجّل الدخول بالبريد الإلكتروني وكلمة المرور.`;
    case 'auth/popup-blocked':
      return 'تم حظر نافذة تسجيل الدخول المنبثقة. اسمح بالنوافذ المنبثقة أو استخدم زر «الدخول عبر إعادة التوجيه».';
    case 'auth/popup-closed-by-user':
      return 'تم إغلاق نافذة تسجيل الدخول قبل إكمال العملية.';
    case 'auth/cancelled-popup-request':
      return 'تم إلغاء الطلب السابق، يرجى المحاولة مرة أخرى.';
    case 'auth/operation-not-supported-in-this-environment':
      return 'هذه البيئة لا تدعم نوافذ Google المنبثقة. استخدم الدخول بالبريد الإلكتروني وكلمة المرور أو افتح الرابط من متصفح Chrome.';
    case 'auth/operation-not-allowed':
      return 'طريقة الدخول هذه غير مفعّلة حالياً في إعدادات Firebase Authentication. فعّلها من لوحة Firebase أو استخدم Google.';
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
    case 'auth/email-already-in-use':
      return 'هذا البريد مسجّل مسبقاً. بدّل إلى تبويب «تسجيل الدخول».';
    case 'auth/weak-password':
      return 'كلمة المرور ضعيفة — استخدم 6 أحرف على الأقل.';
    case 'auth/too-many-requests':
      return 'محاولات كثيرة متتالية. انتظر قليلاً ثم أعد المحاولة.';
    case 'auth/network-request-failed':
      return 'تعذر الاتصال بالإنترنت. تحقق من الشبكة أو أوقف VPN وأعد المحاولة.';
    default:
      return code
        ? `تعذر تسجيل الدخول (${code}). إذا كنت داخل التطبيق على الهاتف جرّب الدخول بالبريد الإلكتروني أو افتح النسخة في متصفح Chrome.`
        : 'تعذر تسجيل الدخول. يرجى التحقق من الاتصال بالإنترنت والمحاولة مجدداً.';
  }
}

export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (msg.includes('the client is offline')) {
      console.error('Firestore appears offline. Please check Firebase configuration.');
      return false;
    }
    return true;
  }
}

export function subscribeAuth(
  onAuthenticated: (user: User, driveToken: string | null) => void,
  onSignedOut: () => void,
) {
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      onAuthenticated(user, cachedDriveToken);
    } else if (!isSigningIn) {
      cachedDriveToken = null;
      onSignedOut();
    }
  });
}

export async function checkRedirectSignIn(): Promise<{ user: User | null; error?: unknown }> {
  try {
    const result = await getRedirectResult(auth, browserPopupRedirectResolver);
    if (result) {
      const credential = GoogleAuthProvider.credentialFromResult(result);
      if (credential?.accessToken) {
        cachedDriveToken = credential.accessToken;
      }
      return { user: result.user };
    }
    return { user: null };
  } catch (error) {
    return { user: null, error };
  }
}

export async function googleSignIn(): Promise<{ user: User; accessToken: string | null }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, basicGoogleProvider, browserPopupRedirectResolver);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      cachedDriveToken = credential.accessToken;
    }
    return { user: result.user, accessToken: cachedDriveToken };
  } finally {
    isSigningIn = false;
  }
}

export async function googleSignInRedirect(): Promise<void> {
  isSigningIn = true;
  try {
    await signInWithRedirect(auth, basicGoogleProvider, browserPopupRedirectResolver);
  } finally {
    isSigningIn = false;
  }
}

export async function emailSignIn(email: string, password: string): Promise<User> {
  isSigningIn = true;
  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    return cred.user;
  } finally {
    isSigningIn = false;
  }
}

export async function emailSignUp(email: string, password: string): Promise<User> {
  isSigningIn = true;
  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await sendEmailVerification(cred.user).catch(() => {});
    return cred.user;
  } finally {
    isSigningIn = false;
  }
}

export async function resendVerificationEmail(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function reloadUser(user: User): Promise<User> {
  await reload(user);
  return auth.currentUser || user;
}

export async function resetUserPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function refreshDriveToken(): Promise<string | null> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, driveGoogleProvider, browserPopupRedirectResolver);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    cachedDriveToken = credential?.accessToken ?? null;
    return cachedDriveToken;
  } finally {
    isSigningIn = false;
  }
}

export function getDriveAccessToken(): string | null {
  return cachedDriveToken;
}

export function clearDriveAccessToken(): void {
  cachedDriveToken = null;
}

export async function signOutAccount(): Promise<void> {
  cachedDriveToken = null;
  await signOut(auth);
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
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
