import { initializeApp } from "firebase/app";
import { getAnalytics, isSupported } from "firebase/analytics";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyBwC0AtY40MHgIWrPukbf-T4_9zvT5D-JM",
  authDomain: "rwanda-interconnect.firebaseapp.com",
  projectId: "rwanda-interconnect",
  storageBucket: "rwanda-interconnect.firebasestorage.app",
  messagingSenderId: "1047651868815",
  appId: "1:1047651868815:web:ffa462c4dbba954bca50fa",
  measurementId: "G-EGNKCT9HSQ",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// Analytics is only initialized in supported browser environments.
export const analyticsPromise = isSupported().then((supported) =>
  supported ? getAnalytics(app) : null
);

export default app;
