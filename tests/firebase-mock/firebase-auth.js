// Test double for firebase-auth.js
const S = window.__fb;
const ACCOUNTS = { "owner@test.in": { pw: "right-pw", uid: "admin-uid" }, "someone@test.in": { pw: "pw2", uid: "random-uid" } };
let cbs = [];
const emit = () => cbs.forEach((cb) => cb(S.user));
export const getAuth = () => ({});
export const browserSessionPersistence = "session";
export async function setPersistence(auth, p) { S.persistence = p; }
export async function signInWithEmailAndPassword(auth, email, pw) {
  const acc = ACCOUNTS[email];
  if (!acc || acc.pw !== pw) { const e = new Error("bad"); e.code = "auth/invalid-credential"; throw e; }
  S.user = { uid: acc.uid, email }; emit(); return { user: S.user };
}
export async function signOut() { S.user = null; emit(); }
export function onAuthStateChanged(auth, cb) { cbs.push(cb); setTimeout(() => cb(S.user), 0); return () => { cbs = cbs.filter((x) => x !== cb); }; }
