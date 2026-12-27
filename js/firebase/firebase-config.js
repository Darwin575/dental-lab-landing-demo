import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyDZfhetCEruqrRGirPXH4iWP8ARXTlb2xM",
  authDomain: "dental-lab-demo.firebaseapp.com",
  projectId: "dental-lab-demo",
  storageBucket: "dental-lab-demo.firebasestorage.app",
  messagingSenderId: "435872609899",
  appId: "1:435872609899:web:e0ac1b44e7ca6acb74e32e"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// Exporting core service references for your other services to use
export { app, db, auth };
