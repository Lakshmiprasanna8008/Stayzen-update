import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
};

const app = initializeApp(firebaseConfig);

let analytics;
try {
  if (import.meta.env.VITE_FIREBASE_PROJECT_ID) {
    analytics = getAnalytics(app);
  }
} catch (e) {
  // If analytics initialization fails (missing config in env), don't crash the app.
  // Common when env vars aren't set during local development.
  // eslint-disable-next-line no-console
  console.warn("Firebase analytics not initialized:", e);
}

// Initialize Firestore with persistence (Offline Support)
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "firebase/firestore";

let db;
try {
  if (import.meta.env.VITE_FIREBASE_PROJECT_ID) {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
    });
  } else {
    // eslint-disable-next-line no-console
    console.warn("Firestore not initialized: VITE_FIREBASE_PROJECT_ID is missing.");
  }
} catch (e) {
  // eslint-disable-next-line no-console
  console.warn("Failed to initialize Firestore:", e);
}

let auth;
try {
  if (import.meta.env.VITE_FIREBASE_API_KEY) {
    auth = getAuth(app);
  } else {
    // eslint-disable-next-line no-console
    console.warn("Auth not initialized: VITE_FIREBASE_API_KEY is missing.");
  }
} catch (e) {
  // eslint-disable-next-line no-console
  console.warn("Firebase auth not initialized:", e);
}

let storage;
try {
  if (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET) {
    storage = getStorage(app);
  } else {
    // eslint-disable-next-line no-console
    console.warn("Storage not initialized: VITE_FIREBASE_STORAGE_BUCKET is missing.");
  }
} catch (e) {
  // eslint-disable-next-line no-console
  console.warn("Firebase storage not initialized:", e);
}

export { db, auth, storage };
export default app;
