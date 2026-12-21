import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, OAuthProvider } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
/**
 * Microsoft 365 federated sign-in via Firebase OAuth (`microsoft.com`
 * provider). Requires the Microsoft provider to be enabled in the Firebase
 * console with a configured Azure AD application; otherwise sign-in surfaces
 * a provider error to the user.
 */
export const microsoftAuthProvider = new OAuthProvider('microsoft.com');
microsoftAuthProvider.setCustomParameters({ prompt: 'select_account' });
microsoftAuthProvider.addScope('email');
microsoftAuthProvider.addScope('profile');
