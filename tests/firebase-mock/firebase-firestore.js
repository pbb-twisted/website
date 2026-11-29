// Test double for firebase-firestore.js. State lives on window.__fb (set by the test).
const S = window.__fb;
const isAdmin = () => S.user && S.user.uid === "admin-uid";   // mirrors firestore.rules
const snap = () => ({ forEach(cb) { Object.entries(S.products).forEach(([id, d]) => cb({ id, data: () => d })); } });
const notify = () => S.listeners.forEach((l) => l(snap()));
S.notify = notify;
const stamp = () => { const t = Date.now() + (S.seq++); return { toMillis: () => t }; };
const resolve = (d) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v && v.__ts ? stamp() : v]));
const deny = () => { const e = new Error("Missing or insufficient permissions."); e.code = "permission-denied"; return e; };

export const getFirestore = () => ({});
export const collection = (db, name) => ({ type: "col", name });
export const doc = (a, b, c) => a && a.type === "col"
  ? { type: "doc", col: a.name, id: "gen" + (++S.seq) }
  : { type: "doc", col: b, id: c };
export const serverTimestamp = () => ({ __ts: true });
export function onSnapshot(ref, next, error) {
  S.reads.push("listen");
  if (S.fail) { setTimeout(() => error({ code: "unavailable" }), 0); return () => {}; }
  S.listeners.push(next);
  setTimeout(() => next(snap()), S.delay || 0);
  return () => { S.listeners = S.listeners.filter((x) => x !== next); };
}
export async function getDocs() { S.reads.push("get"); return snap(); }
export async function setDoc(ref, d) {
  S.log.push(["set", ref.id, JSON.parse(JSON.stringify(d))]);
  if (!isAdmin()) throw deny();
  S.products[ref.id] = resolve(d); notify();
}
export async function updateDoc(ref, d) {
  S.log.push(["update", ref.id, JSON.parse(JSON.stringify(d))]);
  if (!isAdmin()) throw deny();
  S.products[ref.id] = { ...S.products[ref.id], ...resolve(d) }; notify();
}
export async function deleteDoc(ref) {
  S.log.push(["delete", ref.id]);
  if (!isAdmin()) throw deny();
  delete S.products[ref.id]; notify();
}
