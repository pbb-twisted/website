/* Twisted Loops — live product store (Firestore → window.PRODUCTS)

   Loaded as a module on every page. It publishes the current state on
   window.TL_STORE and fires a "tl:products" event on document whenever it
   changes, so shop.js and cart.js can re-render:

     { status: "loading" | "ready" | "error" | "unconfigured", products: [...] }

   Cost control (Firestore free quota: 50,000 reads/day):
   - The shop page keeps a real-time listener, so edits in admin.html appear
     straight away without a refresh.
   - Other pages only read products once, and only when the bag has items
     (the bag needs current names and prices). */

import { isConfigured, getFirestoreKit } from "./firebase.js";

const CART_KEY = "twistedloops.cart.v1";

function publish(status, products = window.PRODUCTS || []) {
  window.PRODUCTS = products;
  window.TL_STORE = { status, products };
  document.dispatchEvent(new CustomEvent("tl:products", { detail: window.TL_STORE }));
}

function fromSnapshot(snap) {
  const list = [];
  snap.forEach((doc) => {
    const p = window.TL.normalizeProduct(doc.id, doc.data());
    if (p) list.push(p);
  });
  return window.TL.sortProducts(list);
}

function cartHasItems() {
  try { return JSON.parse(localStorage.getItem(CART_KEY) || "[]").length > 0; }
  catch (e) { return false; }
}

async function start() {
  if (!isConfigured()) {
    console.warn("Twisted Loops: Firebase isn't set up yet — fill in js/firebase-config.js (see FIREBASE_SETUP.md).");
    publish("unconfigured", []);
    return;
  }

  const live = Boolean(document.querySelector(".product-grid"));
  if (!live && !cartHasItems()) { publish("idle", []); return; }   // nothing here needs products

  publish("loading", []);
  try {
    const { db, fs } = await getFirestoreKit();
    const ref = fs.collection(db, "products");
    if (live) {
      fs.onSnapshot(ref,
        (snap) => publish("ready", fromSnapshot(snap)),
        (err) => { console.error("Twisted Loops: couldn't load products", err.code || err); publish("error"); });
    } else {
      publish("ready", fromSnapshot(await fs.getDocs(ref)));
    }
  } catch (err) {
    console.error("Twisted Loops: couldn't reach Firebase", err);
    publish("error", []);
  }
}

window.TL_STORE = { status: "loading", products: [] };
start();
