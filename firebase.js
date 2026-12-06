// Firebase client initialization for RH Città.
// These web app settings are public identifiers; protect data with Firebase Security Rules.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBhb7aZ0czjamI3R1xX7BcHPMUCZMxJY80",
  authDomain: "rh-citta.firebaseapp.com",
  projectId: "rh-citta",
  storageBucket: "rh-citta.firebasestorage.app",
  messagingSenderId: "530429354017",
  appId: "1:530429354017:web:53ea04c22854db4e64c360"
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
