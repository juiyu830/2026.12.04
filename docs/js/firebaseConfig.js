// Public Firebase Web App configuration; never put service-account keys here.
export const firebaseConfig = {
  apiKey: "AIzaSyDAPVM-W5bmyg7E86TAqo-v-1DWid0NsZM",
  authDomain: "smartmeal-d9329.firebaseapp.com",
  projectId: "smartmeal-d9329",
  storageBucket: "smartmeal-d9329.firebasestorage.app",
  messagingSenderId: "639193188187",
  appId: "1:639193188187:web:c207a2e5784643917a7c7e",
};

export const firebaseAuthConfigured = Object.values(firebaseConfig).every(
  (value) => typeof value === "string" && value.trim().length > 0,
);
