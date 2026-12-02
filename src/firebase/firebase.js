import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';

// Firebase Web configuration for RetailPro (Project: retail-e714f).
const firebaseConfig = {
  apiKey: "AIzaSyCMwI9Z17ZbbsgoVUrwa2WeKpGfetc2CnE",
  authDomain: "retail-e714f.firebaseapp.com",
  projectId: "retail-e714f",
  storageBucket: "retail-e714f.firebasestorage.app",
  messagingSenderId: "555189930865",
  appId: "1:555189930865:web:c0346cfd822f1c997944d0",
  measurementId: "G-GDBFFG9XD2"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
// Keep callable provisioning functions in the same region as the Firestore database.
export const functions = getFunctions(app, 'asia-south2');
export default app;
