/* Twisted Loops — catalogue settings and shared helpers

   Products are no longer typed in here. They live in the Firestore
   `products` collection and are managed from admin.html; js/store.js loads
   them into window.PRODUCTS and tells the page when they change.

   This file keeps what is still edited by hand: the shop tabs, the price
   formatter and the safety helpers every page uses when it shows product
   data. Prices are whole rupees (INR). */

window.PRODUCTS = [];

/* Shop tabs, in display order.
   `id` is also the category value the admin form saves for that tab.
   `match` lists the product categories each tab shows.
   A product whose category isn't listed here still appears under "all",
   and gets its own tab automatically. */
window.SHOP_TABS = [
  { id: "all",              label: "all",              note: "Every piece in the studio, hand-crocheted in small batches." },
  { id: "bags",             label: "bags",             note: "Totes, shoulder bags and buckets, made to carry every day.",  match: ["bags", "totes"] },
  { id: "dresses",          label: "dresses",          note: "Crochet wear, stitched slowly to fit and to last.",           match: ["dresses", "dress"] },
  { id: "hair-accessories", label: "hair accessories", note: "Scrunchies, clips and bows to finish every look.",            match: ["hair-accessories"] },
  { id: "bouquets",         label: "bouquets",         note: "Crochet flowers that never wilt, for gifts that stay.",       match: ["bouquets"] },
  { id: "greeting-cards",   label: "greeting cards",   note: "Cards with a crochet touch, for words worth keeping.",        match: ["greeting-cards"] },
  { id: "keychains",        label: "keychains",        note: "Little loops of joy for your keys, bags and gifting.",        match: ["keychains"] },
  { id: "stationery",       label: "stationery items", note: "Bookmarks, pencil toppers and desk companions.",              match: ["stationery"] },
  { id: "baby",             label: "baby products",    note: "Soft, gentle pieces for the littlest ones.",                  match: ["baby"] },
  { id: "festive-decor",    label: "festive decor",    note: "Handmade touches for every celebration.",                     match: ["festive-decor"] },
  { id: "home",             label: "home decor",       note: "Soft touches for the home: coasters, covers and more.",       match: ["home"] },
  { id: "pouches",          label: "pouches",          note: "Small pouches for cards, coins and everyday bits.",           match: ["pouches"] }
];

window.formatINR = function (amount) {
  return "₹" + Number(amount).toLocaleString("en-IN");
};

/* ---------- Safety helpers (XSS) ----------
   Product text comes from the database, so it is always escaped before it
   is put into HTML, and image addresses are only used if they are https
   links to Firebase Storage or files inside this site's images/ folder. */
window.TL = window.TL || {};

window.TL.esc = function (value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
};

window.TL.safeImageUrl = function (url) {
  if (typeof url !== "string" || !url) return "";
  if (/^images\/[a-z0-9\-_/]+\.(jpe?g|png|webp)$/i.test(url)) return url;
  try {
    const u = new URL(url);
    const okHost = u.hostname === "firebasestorage.googleapis.com" || u.hostname.endsWith(".firebasestorage.app");
    return u.protocol === "https:" && okHost ? u.href : "";
  } catch (e) { return ""; }
};

/* Turn a Firestore document into the shape the pages use, dropping anything
   malformed instead of showing it. */
window.TL.normalizeProduct = function (id, d) {
  if (!d || typeof d.name !== "string" || !d.name.trim()) return null;
  const price = Number(d.price);
  if (!Number.isFinite(price) || price < 0) return null;
  const ts = d.createdAt && typeof d.createdAt.toMillis === "function" ? d.createdAt.toMillis() : 0;
  return {
    id: String(id),
    name: d.name.trim().slice(0, 80),
    price: Math.round(price),
    category: typeof d.category === "string" && d.category ? d.category : "other",
    description: typeof d.description === "string" ? d.description.slice(0, 600) : "",
    inStock: d.inStock !== false,
    image: window.TL.safeImageUrl(d.imageUrl),
    imagePath: typeof d.imagePath === "string" ? d.imagePath : "",
    createdAt: ts
  };
};

/* Newest first; products without a date go last. */
window.TL.sortProducts = function (list) {
  return list.slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0) || a.name.localeCompare(b.name));
};

/* Human label for a category value, from the tabs above. */
window.TL.categoryLabel = function (category) {
  const tab = window.SHOP_TABS.find((t) => t.id === category || (t.match || []).includes(category));
  return tab ? tab.label : String(category || "").replace(/-/g, " ");
};
