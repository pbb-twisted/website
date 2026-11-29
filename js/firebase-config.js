/* Twisted Loops — Firebase project settings (TEMPLATE)

   Fill these in from Firebase Console → Project settings → General →
   "Your apps" → Web app → SDK setup and configuration → Config.
   See FIREBASE_SETUP.md for the full walkthrough.

   These values are NOT secrets. Every Firebase web app ships them to the
   browser; what protects your data is firestore.rules and storage.rules.
   Never put a service-account key or any "private key" in this file.

   Until apiKey and projectId are filled in, the shop shows its
   "coming soon" state and admin.html explains what is missing. */

export const firebaseConfig = {
  apiKey: "",
  authDomain: "",          // e.g. "twisted-loops.firebaseapp.com"
  projectId: "",           // e.g. "twisted-loops"
  storageBucket: "",       // e.g. "twisted-loops.firebasestorage.app"
  messagingSenderId: "",
  appId: ""
};

/* The Firebase Auth UID(s) allowed to manage products.
   Find it in Firebase Console → Authentication → Users → "User UID".
   This only decides what admin.html SHOWS. The real lock is the same UID
   written into firestore.rules and storage.rules — keep all three in sync. */
export const ADMIN_UIDS = [
  // "paste-your-admin-uid-here"
];
