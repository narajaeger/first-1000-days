import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyAx0FXHmij52-GEvAcFPf2uXEucxQuEZ4A",
  authDomain: "first-thousand.firebaseapp.com",
  projectId: "first-thousand",
  storageBucket: "first-thousand.firebasestorage.app",
  messagingSenderId: "971062094520",
  appId: "1:971062094520:web:06531a85ef3a557488624d",
  measurementId: "G-YQ268WF5DK"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);