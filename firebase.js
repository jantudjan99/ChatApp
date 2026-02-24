import { initializeApp } from "https://www.gstatic.com/firebasejs/12.9.0/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/12.9.0/firebase-analytics.js";

export const firebaseConfig = {
  apiKey: "AIzaSyBjpFOpiATDFCfPIlP15dqeYMfl8oy2B0A",
  authDomain: "chatapp-387ce.firebaseapp.com",
  projectId: "chatapp-387ce",
  storageBucket: "chatapp-387ce.firebasestorage.app",
  messagingSenderId: "929661988365",
  appId: "1:929661988365:web:77e25cdf216192e302af44",
  measurementId: "G-JG19JEF1GM"
};
export const app = initializeApp(firebaseConfig);
export const analytics = getAnalytics(app);