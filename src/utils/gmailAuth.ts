import { getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const SCOPES = ['https://www.googleapis.com/auth/gmail.send'];
export const ALLOWED_OWNER_EMAIL = 'onlyone121121@gmail.com';

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({
  prompt: 'select_account',
  login_hint: ALLOWED_OWNER_EMAIL,
});

let isSigningIn = false;
// Strictly in-memory OAuth access token (never localStorage or sessionStorage)
let cachedAccessToken: string | null = null;
let cachedIdToken: string | null = null;

export function initGmailAuth(
  onAuthSuccess?: (user: User, token: string, idToken: string) => void,
  onAuthFailure?: () => void
) {
  return onAuthStateChanged(auth, (user) => {
    if (user) {
      if ((user.email || '').toLowerCase() !== ALLOWED_OWNER_EMAIL) {
        cachedAccessToken = null;
        cachedIdToken = null;
        auth.signOut().catch(() => {});
        onAuthFailure?.();
        return;
      }
      if (cachedAccessToken && cachedIdToken) {
        onAuthSuccess?.(user, cachedAccessToken, cachedIdToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        cachedIdToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      cachedIdToken = null;
      onAuthFailure?.();
    }
  });
}

export async function googleSignInForGmail(): Promise<{
  user: User;
  accessToken: string;
  idToken: string;
}> {
  isSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const email = (result.user.email || '').trim().toLowerCase();
    if (email !== ALLOWED_OWNER_EMAIL) {
      await auth.signOut().catch(() => {});
      cachedAccessToken = null;
      cachedIdToken = null;
      throw new Error(
        `Sirf ${ALLOWED_OWNER_EMAIL} se hi Sign in karein. Kisi doosre Gmail ko code nahi jayega.`
      );
    }

    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Google access token nahi mil paya. Dobara Sign in with Google try karein.');
    }
    const idToken = await result.user.getIdToken();
    cachedAccessToken = credential.accessToken;
    cachedIdToken = idToken;
    return { user: result.user, accessToken: cachedAccessToken, idToken };
  } finally {
    isSigningIn = false;
  }
}

export function getCachedGmailAccessToken(): string | null {
  return cachedAccessToken;
}

export function getCachedFirebaseIdToken(): string | null {
  return cachedIdToken;
}

export async function logoutGmailAuth(): Promise<void> {
  cachedAccessToken = null;
  cachedIdToken = null;
  await auth.signOut();
}
