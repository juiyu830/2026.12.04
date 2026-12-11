import { mockAuthService } from "./mockServices.js";
import { firebaseAuthConfigured, firebaseConfig } from "./firebaseConfig.js";

const demoRequested = new URLSearchParams(window.location.search).get("demo") === "1";
const isLocalhost = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);
export const authMode = demoRequested && isLocalhost ? "demo" : firebaseAuthConfigured ? "firebase" : "unconfigured";
export const canSignInWithGoogle = authMode !== "unconfigured";

let firebaseContextPromise;
async function getFirebaseContext() {
  if (!firebaseAuthConfigured) throw new Error("firebase/not-configured");
  if (!firebaseContextPromise) {
    firebaseContextPromise = Promise.all([
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js"),
    ]).then(([appSdk, authSdk]) => {
      const app = appSdk.getApps().length
        ? appSdk.getApp()
        : appSdk.initializeApp(firebaseConfig);
      const auth = authSdk.getAuth(app);
      const provider = new authSdk.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      return { auth, provider, authSdk };
    }).catch((error) => {
      firebaseContextPromise = undefined;
      throw error;
    });
  }
  return firebaseContextPromise;
}

function normalizeUser(user) {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: user.displayName || user.email || "Google 使用者",
    email: user.email || "",
    photoURL: user.photoURL || "",
    provider: "Google",
  };
}

export const authService = {
  async onAuthStateChanged(callback, onError = () => {}) {
    if (authMode === "demo") {
      callback(mockAuthService.getCurrentUser());
      return () => {};
    }
    if (authMode === "unconfigured") {
      callback(null);
      return () => {};
    }
    const { auth, authSdk } = await getFirebaseContext();
    return authSdk.onAuthStateChanged(auth, (user) => callback(normalizeUser(user)), onError);
  },

  async signInWithGoogle() {
    if (authMode === "demo") return mockAuthService.signInWithGoogle();
    if (authMode === "unconfigured") throw new Error("firebase/not-configured");
    const { auth, provider, authSdk } = await getFirebaseContext();
    const result = await authSdk.signInWithPopup(auth, provider);
    return normalizeUser(result.user);
  },

  async signOut() {
    if (authMode === "demo") return mockAuthService.signOut();
    if (authMode === "unconfigured") return;
    const { auth, authSdk } = await getFirebaseContext();
    await authSdk.signOut(auth);
  },
};

export function describeAuthError(error) {
  const messages = {
    "firebase/not-configured": "尚未填入 Firebase Web App 設定，因此目前不能進行 Google 登入。",
    "auth/unauthorized-domain": "這個網站網域尚未加入 Firebase 授權網域。請在 Firebase Console 的 Authentication > Settings > Authorized domains 加入目前網域。",
    "auth/operation-not-allowed": "Firebase 尚未啟用 Google 登入。請在 Authentication > Sign-in method 啟用 Google Provider。",
    "auth/popup-blocked": "瀏覽器封鎖了登入視窗，請允許此網站開啟彈出式視窗後重試。",
    "auth/popup-closed-by-user": "登入視窗已關閉，尚未完成登入。",
    "auth/cancelled-popup-request": "登入流程已取消，請重新嘗試。",
    "auth/network-request-failed": "連線失敗，請確認網路後重試。",
  };
  return messages[error?.code] || `Google 登入失敗，請稍後重試。${error?.code ? `（${error.code}）` : ""}`;
}
