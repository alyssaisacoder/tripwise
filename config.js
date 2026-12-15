// Firebase web config — the SAME project as Splitwiser, so Trip Wise can read the trip's flights, hotels and trains.
// These values identify the project; they are not passwords. Data is protected by firestore.rules.
export const firebaseConfig = {
  apiKey: "AIzaSyBgxH7GzHbTeiAqUDaPLDC0rFyYCgTCD94",
  authDomain: "splitwiser-306f8.firebaseapp.com",
  projectId: "splitwiser-306f8",
  storageBucket: "splitwiser-306f8.firebasestorage.app",
  messagingSenderId: "960775437333",
  appId: "1:960775437333:web:e5d06928cc64b72eb3e21c"
};
// Where Splitwiser lives (for the "Open Splitwiser" button). Relative works when both are on alyssaisacoder.github.io.
export const SPLITWISER_URL = '../splitwiser/';
