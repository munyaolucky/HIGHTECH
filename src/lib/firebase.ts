import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, OAuthProvider } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

// Microsoft Entra ID / Microsoft 365 (enable the "Microsoft" provider in Firebase Console > Authentication).
export const microsoftAuthProvider = new OAuthProvider('microsoft.com');
microsoftAuthProvider.setCustomParameters({ prompt: 'select_account' });
microsoftAuthProvider.addScope('email');
microsoftAuthProvider.addScope('profile');
