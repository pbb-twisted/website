/* Twisted Loops — shared Firebase loader (modular SDK from Google's CDN)

   The SDK version is pinned so a Firebase release can never change the live
   site without us testing it first. To upgrade, change SDK_VERSION here and
   in js/admin.js, then test the shop and admin pages. */

import { firebaseConfig, ADMIN_UIDS } from "./firebase-config.js";

export const SDK_VERSION = "10.14.1";
export const SDK = `https://www.gstatic.com/firebasejs/${SDK_VERSION}/`;

export { firebaseConfig, ADMIN_UIDS };

/** True once the owner has pasted the project config into firebase-config.js. */
export function isConfigured() {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

let appPromise = null;

/** Initialise the Firebase app once and reuse it. */
export function getFirebaseApp() {
  if (!appPromise) {
    appPromise = import(SDK + "firebase-app.js").then(({ initializeApp, getApps, getApp }) =>
      getApps().length ? getApp() : initializeApp(firebaseConfig));
  }
  return appPromise;
}

/** Firestore + the functions the storefront needs (loaded on demand). */
export async function getFirestoreKit() {
  const [app, fs] = await Promise.all([getFirebaseApp(), import(SDK + "firebase-firestore.js")]);
  return { db: fs.getFirestore(app), fs };
}
