// Import Firebase core, database, and authentication from the CDN
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyDZfhetCEruqrRGirPXH4iWP8ARXTlb2xM",
  authDomain: "dental-lab-demo.firebaseapp.com",
  projectId: "dental-lab-demo",
  storageBucket: "dental-lab-demo.firebasestorage.app",
  messagingSenderId: "435872609899",
  appId: "1:435872609899:web:e0ac1b44e7ca6acb74e32e"
};

// Initialize the Firebase services
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

// Export them so our other scripts can use them
export { app, db, auth };
