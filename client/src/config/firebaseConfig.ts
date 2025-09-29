// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth , GoogleAuthProvider } from "firebase/auth";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyB9OOvyMpDxNKV0FbpHJq3od2vwLkdnKjk",
  authDomain: "macrowise-prototype.firebaseapp.com",
  projectId: "macrowise-prototype",
  storageBucket: "macrowise-prototype.firebasestorage.app",
  messagingSenderId: "69404354813",
  appId: "1:69404354813:web:6e18fac1cee22b93bd7694",
  measurementId: "G-D0WBM2NZRJ",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const provider = new GoogleAuthProvider();