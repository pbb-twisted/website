/* Twisted Loops — end-to-end tests for the Firebase storefront and admin.

   Run from the repo root:
     python3 -m http.server 5173 &      # serve the site
     node tests/firebase.test.cjs

   The real Firebase SDK is swapped for the small fakes in tests/firebase-mock/,
   which keep data in memory and refuse writes from anyone but "admin-uid"
   (like our rules). These tests check the website's behaviour; the security
   rules themselves are checked in the Firebase Console Rules Playground
   (see FIREBASE_SETUP.md). */

const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const BASE = process.env.BASE_URL || "http://localhost:5173";
const MOCK_DIR = path.join(__dirname, "firebase-mock");
const PHOTO = path.join(__dirname, "..", "images", "og-image.jpg");

const CONFIG = `
export const firebaseConfig = { apiKey: "test-key", authDomain: "t.firebaseapp.com", projectId: "test",
  storageBucket: "test.firebasestorage.app", messagingSenderId: "1", appId: "1:1:web:1" };
export const ADMIN_UIDS = ["admin-uid"];`;

const URL_OK = "https://firebasestorage.googleapis.com/v0/b/test.firebasestorage.app/o/products%2Fa%2F1.webp?alt=media";
const SEED = {
  a: { name: "Sage Tote", price: 1899, category: "bags", description: "Roomy tote.", inStock: true,
       imageUrl: URL_OK, imagePath: "products/a/1.webp", createdAt: { __ms: 3 } },
  b: { name: "Rose Scrunchie", price: 299, category: "hair-accessories", description: "Soft.", inStock: false,
       imageUrl: URL_OK, imagePath: "products/b/1.webp", createdAt: { __ms: 2 } },
  x: { name: '<img src=x onerror="window.__xss=1">Bad', price: 500, category: "bags",
       description: "<script>window.__xss=2</script>", inStock: true, imageUrl: "javascript:alert(1)",
       imagePath: "products/x/1.webp", createdAt: { __ms: 1 } }
};

let passed = 0, failed = 0;
function check(cond, label) {
  if (cond) { passed++; console.log("  ✓ " + label); }
  else { failed++; console.log("  ✗ " + label); }
}

async function newPage(browser, { configured = true, delay = 0, fail = false, seed = SEED, viewport } = {}) {
  const ctx = await browser.newContext({ viewport: viewport || { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  await page.addInitScript(({ seed, delay, fail }) => {
    const products = {};
    for (const [id, d] of Object.entries(seed)) {
      products[id] = { ...d, createdAt: d.createdAt ? { toMillis: () => d.createdAt.__ms } : undefined };
    }
    window.__fb = { products, listeners: [], log: [], reads: [], files: { "products/a/1.webp": { size: 1 } },
                    user: null, seq: 100, delay, fail };
  }, { seed, delay, fail });
  await page.route(/googleapis\.com\/css|fonts\.gstatic|checkout\.razorpay/, (r) => r.abort());
  await page.route(/firebasestorage\.googleapis\.com/, (r) =>
    r.fulfill({ contentType: "image/jpeg", body: fs.readFileSync(PHOTO) }));
  await page.route(/www\.gstatic\.com\/firebasejs\/[\d.]+\/(firebase-[a-z]+\.js)/, (r) => {
    const file = r.request().url().match(/(firebase-[a-z]+\.js)/)[1];
    r.fulfill({ contentType: "text/javascript", body: fs.readFileSync(path.join(MOCK_DIR, file), "utf8") });
  });
  if (configured) {
    await page.route(/\/js\/firebase-config\.js$/, (r) => r.fulfill({ contentType: "text/javascript", body: CONFIG }));
  }
  return page;
}

(async () => {
  const browser = await chromium.launch();

  console.log("Shop — not configured yet");
  {
    const page = await newPage(browser, { configured: false });
    await page.goto(BASE + "/shop.html");
    await page.waitForSelector(".shop-empty");
    check(await page.locator(".product").count() === 0, "no product cards");
    check((await page.textContent(".shop-empty h3")).includes("coming soon"), "shows the coming-soon state");
    check(page.errors.length === 0, "no script errors");
    await page.context().close();
  }

  console.log("Shop — loading skeletons, then live products");
  {
    const page = await newPage(browser, { delay: 600 });
    await page.goto(BASE + "/shop.html");
    await page.waitForSelector(".product.is-skeleton");
    check(await page.locator(".product.is-skeleton").count() === 6, "6 skeleton cards while loading");
    check(await page.getAttribute(".product-grid", "aria-busy") === "true", "grid marked aria-busy");
    await page.waitForSelector(".product:not(.is-skeleton)");
    check(await page.locator(".product").count() === 3, "3 products rendered from Firestore");
    const first = await page.textContent(".product:first-child h3");
    check(first === "Sage Tote", "newest product first");
    check(await page.locator('.product[data-id="a"] img').getAttribute("src") === URL_OK, "Storage photo shown as <img>");
    check(await page.locator('.product[data-id="a"] img').getAttribute("alt") === "Sage Tote", "photo has alt text");
    check((await page.textContent('.product[data-id="a"] .product-category')).includes("bags"), "category label shown");
    check((await page.textContent('.product[data-id="a"] .stock-pill')).includes("in stock"), "In Stock badge");
    check((await page.textContent('.product[data-id="b"] .stock-pill')).includes("sold out"), "Sold Out badge");
    check(await page.locator('.product[data-id="b"] .add').isDisabled(), "sold-out button disabled");
    check((await page.textContent(".product[data-id='b'] .price")) === "₹299", "price formatted in rupees");
    // XSS: database text must be shown as text, never run
    check(await page.evaluate(() => window.__xss) === undefined, "malicious name/description did not run");
    check((await page.textContent('.product[data-id="x"] h3')).includes("<img"), "malicious name shown as plain text");
    check(await page.locator('.product[data-id="x"] .product-media.is-placeholder').count() === 1, "javascript: image URL rejected");
    check((await page.textContent("#tab-bags .shop-tab-count")).trim() === "2 pieces", "tab counts update");
    check(await page.evaluate(() => window.__fb.reads.join()) === "listen", "shop uses one real-time listener");

    // Real-time: admin adds a product → shop updates without reload
    await page.evaluate(() => {
      window.__fb.products.k = { name: "Bunny Keychain", price: 249, category: "keychains", inStock: true,
        imageUrl: "", imagePath: "", createdAt: { toMillis: () => 99 } };
      window.__fb.notify();
    });
    await page.waitForSelector('.product[data-id="k"]');
    check(true, "new product appears live");
    await page.click("#tab-keychains");
    check(await page.locator(".product").count() === 1, "keychains tab filters live data");
    check(page.url().endsWith("#keychains"), "tab deep link kept");

    // Cart uses live data; going sold out blocks checkout
    await page.click('.product[data-id="k"] .add');
    await page.waitForSelector(".cart-drawer.open .cart-item");
    check((await page.textContent(".cart-item .name")) === "Bunny Keychain", "bag shows the product");
    check(!(await page.locator(".cart-checkout").isDisabled()), "checkout enabled");
    await page.evaluate(() => { window.__fb.products.k.inStock = false; window.__fb.notify(); });
    await page.waitForSelector(".cart-item.is-sold-out");
    check(await page.locator(".cart-checkout").isDisabled(), "checkout blocked once item sells out");
    await page.evaluate(() => { delete window.__fb.products.k; window.__fb.notify(); });
    await page.waitForSelector(".cart-empty");
    check(await page.evaluate(() => JSON.parse(localStorage.getItem("twistedloops.cart.v1")).length) === 0, "deleted product leaves the bag");
    check(page.errors.length === 0, "no script errors");
    await page.context().close();
  }

  console.log("Shop — empty collection and errors");
  {
    const page = await newPage(browser, { seed: {} });
    await page.goto(BASE + "/shop.html#dress");
    await page.waitForSelector(".shop-empty");
    check((await page.textContent(".shop-empty h3")).includes("dresses, coming soon"), "#dress alias opens empty dresses tab");
    await page.context().close();

    const page2 = await newPage(browser, { fail: true });
    await page2.goto(BASE + "/shop.html");
    await page2.waitForSelector(".shop-empty");
    check((await page2.textContent(".shop-empty h3")).includes("couldn't load"), "Firestore error shows a friendly message");
    await page2.context().close();
  }

  console.log("Other pages — no reads unless the bag has items");
  {
    const page = await newPage(browser);
    await page.goto(BASE + "/index.html");
    await page.waitForTimeout(300);
    check(await page.evaluate(() => window.__fb.reads.length) === 0, "home page reads nothing with an empty bag");
    await page.evaluate(() => localStorage.setItem("twistedloops.cart.v1", JSON.stringify([{ id: "a", qty: 2 }])));
    await page.reload();
    await page.waitForFunction(() => window.TL_STORE && window.TL_STORE.status === "ready");
    check(await page.evaluate(() => window.__fb.reads.join()) === "get", "one-time read when the bag has items");
    check((await page.textContent(".nav-cart .count")) === "2", "bag count shown");
    check((await page.textContent(".cart-total .amount")) === "₹3,798", "total uses the live price");
    await page.context().close();
  }

  console.log("Admin — sign in and access control");
  const page = await newPage(browser, { viewport: { width: 390, height: 844 } });
  page.on("dialog", (d) => d.accept());
  {
    await page.goto(BASE + "/admin.html");
    await page.waitForSelector('[data-view="login"]:not([hidden])');
    check(await page.locator('[data-view="dashboard"]').isHidden(), "dashboard hidden before sign-in");
    await page.fill('input[name="email"]', "owner@test.in");
    await page.fill('input[name="password"]', "wrong");
    await page.click(".login-form button[type=submit]");
    await page.waitForSelector(".login-form .form-error:not([hidden])");
    check((await page.textContent(".login-form .form-error")).includes("don't match"), "wrong password message");

    await page.fill('input[name="email"]', "someone@test.in");
    await page.fill('input[name="password"]', "pw2");
    await page.click(".login-form button[type=submit]");
    await page.waitForSelector('[data-view="denied"]:not([hidden])');
    check(await page.locator('[data-view="dashboard"]').isHidden(), "non-admin account is refused");
    await page.click('[data-view="denied"] .admin-logout');
    await page.waitForSelector('[data-view="login"]:not([hidden])');

    await page.fill('input[name="email"]', "owner@test.in");
    await page.fill('input[name="password"]', "right-pw");
    await page.click(".login-form button[type=submit]");
    await page.waitForSelector('[data-view="dashboard"]:not([hidden])');
    check(true, "admin sees the dashboard");
    check(await page.evaluate(() => window.__fb.persistence) === "session", "session-only sign-in");
    await page.waitForSelector('.inv-item[data-id="a"]');
    check(await page.locator(".inv-item").count() === 3, "inventory lists all products");
    check(await page.evaluate(() => window.__xss) === undefined, "inventory escapes malicious data");
    check((await page.textContent(".inventory-count")).includes("3 pieces · 2 in stock"), "inventory summary");
    check(await page.locator("select[name=category] option").count() === 11, "category list from the shop tabs");
  }

  console.log("Admin — add a product");
  {
    await page.click(".form-submit");
    check((await page.textContent(".product-form .form-error")).includes("name"), "validation: name required");
    await page.fill('input[name="name"]', "Lavender Bouquet");
    await page.fill('input[name="price"]', "12.5");
    await page.click(".form-submit");
    check((await page.textContent(".product-form .form-error")).includes("whole number"), "validation: whole rupees only");
    await page.fill('input[name="price"]', "1450");
    await page.click(".form-submit");
    check((await page.textContent(".product-form .form-error")).includes("photo"), "validation: photo required");

    await page.setInputFiles('input[name="image"]', PHOTO);
    check(await page.locator(".photo-preview").isVisible(), "photo preview shown");
    await page.selectOption("select[name=category]", "bouquets");
    await page.fill("textarea[name=description]", "Never wilts.");
    await page.click(".form-submit");
    await page.waitForSelector(".admin-toast.is-success:has-text('Added')");
    check((await page.locator(".admin-toast.is-success").last().textContent()).includes("Added “Lavender Bouquet”"), "success notification");
    const st = await page.evaluate(() => window.__fb);
    const set = st.log.find((l) => l[0] === "set");
    check(st.progressSeen, "upload progress reported");
    const files = Object.entries(st.files).filter(([p]) => p.startsWith("products/gen"));
    check(files.length === 1, "one photo uploaded to Storage");
    check(files[0][1].type === "image/webp", "photo converted to WebP");
    check(files[0][1].size < 2 * 1024 * 1024, `photo under 2 MB (${Math.round(files[0][1].size / 1024)} KB)`);
    check(/^products\/gen\d+\/\d+\.webp$/.test(files[0][0]), "photo path matches the rules pattern");
    const d = set[2];
    check(d.price === 1450 && Number.isInteger(d.price), "price saved as a whole number");
    check(d.category === "bouquets" && d.inStock === true && d.name === "Lavender Bouquet", "fields saved");
    check(d.imagePath === files[0][0] && d.imageUrl.startsWith("https://firebasestorage.googleapis.com/"), "photo URL and path saved");
    check(d.createdAt.__ts && d.updatedAt.__ts, "server timestamps used");
    check(Object.keys(d).sort().join() === "category,createdAt,description,imagePath,imageUrl,inStock,name,price,updatedAt", "only allowed fields written");
    await page.waitForSelector(`.inv-item[data-id="${set[1]}"]`);
    check(await page.locator(".inv-item").first().getAttribute("data-id") === set[1], "new product tops the inventory");
    check(await page.inputValue('input[name="name"]') === "", "form resets after save");
  }

  console.log("Admin — edit, stock toggle, delete");
  {
    const id = (await page.evaluate(() => window.__fb.log.find((l) => l[0] === "set")))[1];
    const oldPath = await page.evaluate((id) => window.__fb.products[id].imagePath, id);
    await page.click(`.inv-item[data-id="${id}"] [data-act=edit]`);
    check(await page.inputValue('input[name="name"]') === "Lavender Bouquet", "edit loads the product");
    check((await page.textContent(".form-submit")) === "save changes", "form switches to edit mode");
    await page.fill('input[name="price"]', "1600");
    await page.click(".form-submit");
    await page.waitForFunction((id) => window.__fb.products[id].price === 1600, id);
    check(await page.evaluate((id) => window.__fb.products[id].imagePath, id) === oldPath, "edit without new photo keeps the photo");

    await page.click(`.inv-item[data-id="${id}"] [data-act=edit]`);
    await page.setInputFiles('input[name="image"]', PHOTO);
    await page.click(".form-submit");
    await page.waitForFunction(([id, old]) => window.__fb.products[id].imagePath !== old, [id, oldPath]);
    check(await page.evaluate((p) => !window.__fb.files[p], oldPath), "replacing the photo deletes the old one");

    await page.click(`.inv-item[data-id="${id}"] [data-act=stock]`);
    await page.waitForFunction((id) => window.__fb.products[id].inStock === false, id);
    check(true, "mark sold out works");
    await page.waitForSelector(`.inv-item[data-id="${id}"].is-sold-out`);

    const newPath = await page.evaluate((id) => window.__fb.products[id].imagePath, id);
    await page.click(`.inv-item[data-id="${id}"] [data-act=delete]`);
    await page.waitForFunction((id) => !window.__fb.products[id], id);
    check(await page.evaluate((p) => !window.__fb.files[p], newPath), "delete removes the photo from Storage");
    await page.waitForSelector(`.inv-item[data-id="${id}"]`, { state: "detached" });
    check(true, "delete removes the product from Firestore and the list");
    await page.screenshot({ path: process.env.SHOT_DIR ? path.join(process.env.SHOT_DIR, "admin-mobile.png") : "/dev/null", fullPage: true });

    await page.click(".admin-bar .admin-logout");
    await page.waitForSelector('[data-view="login"]:not([hidden])');
    check(await page.locator('[data-view="dashboard"]').isHidden(), "logout hides the dashboard");
    check(page.errors.length === 0, "no script errors " + page.errors.join(" | "));
  }

  await browser.close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
