/* Twisted Loops — studio admin (admin.html)

   Sign in with Firebase Auth (email + password), then add, edit, mark
   sold out and delete products. Photos go to Firebase Storage, product
   details to the Firestore `products` collection.

   Security model, in plain words:
   - This page only HIDES the tools from people who aren't the admin.
   - The real protection is firestore.rules and storage.rules, which let
     anyone read but only the admin UID write. Even if someone copies this
     page, or creates their own account, Google refuses their writes. */

import { SDK, isConfigured, getFirebaseApp, ADMIN_UIDS } from "./firebase.js";
import { checkImageFile, compressImage } from "./image-tools.js";

const $ = (sel, root = document) => root.querySelector(sel);
const esc = window.TL.esc;

/* ---------------- Views and notifications ---------------- */

function show(view) {
  document.querySelectorAll("[data-view]").forEach((el) => { el.hidden = el.dataset.view !== view; });
}

function notify(message, type = "success") {
  const stack = $(".toast-stack");
  const el = document.createElement("div");
  el.className = `admin-toast is-${type}`;
  el.setAttribute("role", type === "error" ? "alert" : "status");
  el.innerHTML = `<span></span><button type="button" aria-label="dismiss">×</button>`;
  el.firstChild.textContent = message;
  const close = () => el.remove();
  el.querySelector("button").addEventListener("click", close);
  while (stack.children.length >= 3) stack.firstElementChild.remove();   // keep it tidy
  stack.appendChild(el);
  setTimeout(close, type === "error" ? 8000 : 4000);
}

function setError(form, message) {
  const box = $(".form-error", form);
  box.textContent = message || "";
  box.hidden = !message;
}

/* Friendly wording for the Firebase errors the owner is likely to see. */
function explain(err) {
  const code = (err && err.code) || "";
  const map = {
    "auth/invalid-credential": "That email and password don't match.",
    "auth/invalid-email": "Please enter a valid email address.",
    "auth/user-disabled": "This account has been disabled.",
    "auth/too-many-requests": "Too many attempts. Please wait a few minutes and try again.",
    "auth/network-request-failed": "No connection. Check your internet and try again.",
    "permission-denied": "Firebase refused this change. Check that your UID is in firestore.rules.",
    "storage/unauthorized": "Firebase refused the photo. Check storage.rules (admin UID, JPG/PNG/WebP, under 2 MB).",
    "storage/quota-exceeded": "Storage quota reached. Check your Firebase plan and usage.",
    "storage/retry-limit-exceeded": "The upload kept failing. Check your connection and try again.",
    "storage/canceled": "Upload cancelled.",
    "unavailable": "Firebase is unreachable right now. Try again in a moment."
  };
  return map[code] || (err && err.message) || "Something went wrong. Please try again.";
}

/* ---------------- Start ---------------- */

async function main() {
  if (!isConfigured()) { show("setup"); return; }

  let app, A, F, S;
  try {
    [app, A, F, S] = await Promise.all([
      getFirebaseApp(),
      import(SDK + "firebase-auth.js"),
      import(SDK + "firebase-firestore.js"),
      import(SDK + "firebase-storage.js")
    ]);
  } catch (err) {
    console.error(err);
    show("setup");
    $('[data-view="setup"] h1').textContent = "Couldn't reach Firebase.";
    $('[data-view="setup"] p').textContent = "Check your internet connection and reload the page.";
    return;
  }

  const auth = A.getAuth(app);
  const db = F.getFirestore(app);
  const storage = S.getStorage(app);
  const productsCol = F.collection(db, "products");

  // Stay signed in only until this browser tab is closed (safer on shared devices).
  await A.setPersistence(auth, A.browserSessionPersistence).catch(() => {});

  /* ---------- Sign in / out ---------- */

  const loginForm = $(".login-form");
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = loginForm.email.value.trim();
    const password = loginForm.password.value;
    if (!email || !password) { setError(loginForm, "Enter your email and password."); return; }
    const btn = $("button[type=submit]", loginForm);
    btn.disabled = true; btn.textContent = "signing in…";
    setError(loginForm, "");
    try {
      await A.signInWithEmailAndPassword(auth, email, password);
      loginForm.reset();
    } catch (err) {
      setError(loginForm, explain(err));
    } finally {
      btn.disabled = false; btn.textContent = "sign in";
    }
  });

  document.querySelectorAll(".admin-logout").forEach((b) =>
    b.addEventListener("click", () => A.signOut(auth).then(() => notify("Logged out."))));

  let stopInventory = null;
  A.onAuthStateChanged(auth, (user) => {
    const bar = $(".admin-user");
    if (stopInventory) { stopInventory(); stopInventory = null; }
    if (!user) {
      bar.hidden = true;
      show("login");
      return;
    }
    bar.hidden = false;
    $(".admin-email").textContent = user.email || "";
    if (!ADMIN_UIDS.includes(user.uid)) {
      $(".denied-email").textContent = user.email || user.uid;
      console.info("Signed-in UID (add it to ADMIN_UIDS and the rules if this is you):", user.uid);
      show("denied");
      return;
    }
    show("dashboard");
    stopInventory = watchInventory();
  });

  /* ---------- Product form ---------- */

  const form = $(".product-form");
  const fileInput = form.image;
  const preview = $(".photo-preview", form);
  const progressBox = $(".upload-progress", form);
  const progressBar = $("progress", progressBox);
  let editing = null;          // product being edited, or null when adding
  let previewUrl = null;

  form.category.innerHTML = window.SHOP_TABS
    .filter((t) => t.id !== "all")
    .map((t) => `<option value="${esc(t.id)}">${esc(t.label)}</option>`)
    .join("");

  function setPreview(src) {
    if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = null; }
    preview.hidden = !src;
    if (src) preview.src = src; else preview.removeAttribute("src");
    $(".photo-hint", form).hidden = Boolean(src);
  }

  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    if (!file) { setPreview(editing ? editing.image : ""); return; }
    const problem = checkImageFile(file);
    if (problem) { setError(form, problem); fileInput.value = ""; return; }
    setError(form, "");
    setPreview(URL.createObjectURL(file));
    previewUrl = preview.src;
  });

  function setProgress(pct, text) {
    progressBox.hidden = pct == null;
    if (pct == null) return;
    progressBar.value = pct;
    $(".progress-pct", progressBox).textContent = `${Math.round(pct)}%`;
    if (text) $(".progress-text", progressBox).textContent = text;
  }

  function resetForm() {
    editing = null;
    form.reset();
    form.inStock.checked = true;
    setPreview("");
    setError(form, "");
    setProgress(null);
    $(".form-eyebrow").textContent = "new piece";
    $("#form-title").textContent = "Add a product.";
    $(".form-submit", form).textContent = "add product";
    $(".form-cancel", form).hidden = true;
  }

  function startEdit(p) {
    editing = p;
    form.name.value = p.name;
    form.price.value = p.price;
    if (![...form.category.options].some((o) => o.value === p.category)) {
      form.category.insertAdjacentHTML("beforeend", `<option value="${esc(p.category)}">${esc(p.category)}</option>`);
    }
    form.category.value = p.category;
    form.description.value = p.description;
    form.inStock.checked = p.inStock;
    fileInput.value = "";
    setPreview(p.image);
    setError(form, "");
    $(".form-eyebrow").textContent = "editing";
    $("#form-title").textContent = p.name;
    $(".form-submit", form).textContent = "save changes";
    $(".form-cancel", form).hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
    form.name.focus({ preventScroll: true });
  }
  $(".form-cancel", form).addEventListener("click", resetForm);

  /* Validate on our side for quick feedback; the rules validate again. */
  function readForm() {
    const name = form.name.value.trim();
    const price = Number(form.price.value);
    const category = form.category.value;
    const description = form.description.value.trim();
    if (!name) return { error: "Give the piece a name." };
    if (name.length > 80) return { error: "Keep the name under 80 characters." };
    if (!Number.isInteger(price) || price < 1 || price > 100000) return { error: "Price must be a whole number of rupees between 1 and 1,00,000." };
    if (!/^[a-z0-9-]{1,40}$/.test(category)) return { error: "Choose a category." };
    if (description.length > 600) return { error: "Keep the description under 600 characters." };
    return { data: { name, price, category, description, inStock: form.inStock.checked } };
  }

  function uploadPhoto(blob, productId) {
    const ext = blob.type === "image/webp" ? "webp" : "jpg";
    const path = `products/${productId}/${Date.now()}.${ext}`;
    const fileRef = S.ref(storage, path);
    const task = S.uploadBytesResumable(fileRef, blob, {
      contentType: blob.type,
      cacheControl: "public, max-age=31536000, immutable"
    });
    return new Promise((resolve, reject) => {
      task.on("state_changed",
        (snap) => setProgress(snap.totalBytes ? (snap.bytesTransferred / snap.totalBytes) * 100 : 0, "uploading photo…"),
        reject,
        async () => resolve({ path, url: await S.getDownloadURL(task.snapshot.ref) }));
    });
  }

  async function removePhoto(path) {
    if (!path) return;
    try { await S.deleteObject(S.ref(storage, path)); }
    catch (err) { if (err.code !== "storage/object-not-found") console.warn("Photo not deleted:", path, err.code); }
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const { data, error } = readForm();
    if (error) { setError(form, error); return; }
    const file = fileInput.files[0];
    if (!editing && !file) { setError(form, "Add a photo of the piece."); return; }
    if (file) {
      const problem = checkImageFile(file);
      if (problem) { setError(form, problem); return; }
    }

    setError(form, "");
    const submit = $(".form-submit", form);
    const label = submit.textContent;
    form.querySelectorAll("input, select, textarea, button").forEach((el) => { el.disabled = true; });
    submit.textContent = "saving…";

    let uploaded = null;
    try {
      const docRef = editing ? F.doc(db, "products", editing.id) : F.doc(productsCol);
      if (file) {
        setProgress(0, "preparing photo…");
        const blob = await compressImage(file);
        uploaded = await uploadPhoto(blob, docRef.id);
        setProgress(100, "saving details…");
      }

      if (editing) {
        const changes = { ...data, updatedAt: F.serverTimestamp() };
        if (uploaded) { changes.imageUrl = uploaded.url; changes.imagePath = uploaded.path; }
        await F.updateDoc(docRef, changes);
        if (uploaded && editing.imagePath && editing.imagePath !== uploaded.path) await removePhoto(editing.imagePath);
        notify(`Saved “${data.name}”.`);
      } else {
        await F.setDoc(docRef, {
          ...data,
          imageUrl: uploaded.url,
          imagePath: uploaded.path,
          createdAt: F.serverTimestamp(),
          updatedAt: F.serverTimestamp()
        });
        notify(`Added “${data.name}” to the shop.`);
      }
      uploaded = null;
      resetForm();
    } catch (err) {
      console.error("Save failed:", err.code || err);
      if (uploaded) await removePhoto(uploaded.path);   // don't leave an orphan photo behind
      setProgress(null);
      setError(form, explain(err));
      notify(explain(err), "error");
    } finally {
      form.querySelectorAll("input, select, textarea, button").forEach((el) => { el.disabled = false; });
      if (submit.textContent === "saving…") submit.textContent = label;
    }
  });

  /* ---------- Inventory ---------- */

  const list = $(".inventory-list");
  let inventory = [];

  function row(p) {
    const thumb = p.image
      ? `<img src="${esc(p.image)}" alt="" loading="lazy" width="64" height="80">`
      : `<span class="inv-thumb-empty" aria-hidden="true"></span>`;
    return `
      <li class="inv-item${p.inStock ? "" : " is-sold-out"}" data-id="${esc(p.id)}">
        <div class="inv-thumb">${thumb}</div>
        <div class="inv-info">
          <strong class="inv-name">${esc(p.name)}</strong>
          <span class="inv-meta">${window.formatINR(p.price)} · ${esc(window.TL.categoryLabel(p.category))}</span>
          <span class="stock-pill ${p.inStock ? "is-in" : "is-out"}">${p.inStock ? "in stock" : "sold out"}</span>
        </div>
        <div class="inv-actions">
          <button type="button" class="inv-btn" data-act="edit" aria-label="Edit ${esc(p.name)}">edit</button>
          <button type="button" class="inv-btn" data-act="stock" aria-label="Mark ${esc(p.name)} as ${p.inStock ? "sold out" : "in stock"}">${p.inStock ? "mark sold out" : "mark in stock"}</button>
          <button type="button" class="inv-btn is-danger" data-act="delete" aria-label="Delete ${esc(p.name)}">delete</button>
        </div>
      </li>`;
  }

  function renderInventory() {
    list.removeAttribute("aria-busy");
    const inStock = inventory.filter((p) => p.inStock).length;
    $(".inventory-count").textContent = inventory.length
      ? `${inventory.length} ${inventory.length === 1 ? "piece" : "pieces"} · ${inStock} in stock`
      : "";
    list.innerHTML = inventory.length
      ? inventory.map(row).join("")
      : `<li class="inv-empty">No products yet. Add your first piece with the form.</li>`;
  }

  function watchInventory() {
    list.setAttribute("aria-busy", "true");
    list.innerHTML = `<li class="inv-empty">loading…</li>`;
    return F.onSnapshot(productsCol, (snap) => {
      const items = [];
      snap.forEach((d) => { const p = window.TL.normalizeProduct(d.id, d.data()); if (p) items.push(p); });
      inventory = window.TL.sortProducts(items);
      renderInventory();
    }, (err) => {
      console.error("Inventory failed:", err.code || err);
      list.innerHTML = `<li class="inv-empty">Couldn't load products: ${esc(explain(err))}</li>`;
    });
  }

  list.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const p = inventory.find((x) => x.id === btn.closest(".inv-item").dataset.id);
    if (!p) return;

    if (btn.dataset.act === "edit") { startEdit(p); return; }

    if (btn.dataset.act === "stock") {
      btn.disabled = true;
      try {
        await F.updateDoc(F.doc(db, "products", p.id), { inStock: !p.inStock, updatedAt: F.serverTimestamp() });
        notify(`“${p.name}” is now ${p.inStock ? "sold out" : "in stock"}.`);
      } catch (err) { notify(explain(err), "error"); btn.disabled = false; }
      return;
    }

    if (btn.dataset.act === "delete") {
      if (!confirm(`Delete “${p.name}”? This removes it from the shop and deletes its photo. This can't be undone.`)) return;
      btn.disabled = true;
      try {
        await F.deleteDoc(F.doc(db, "products", p.id));   // product first: an orphan photo is harmless
        await removePhoto(p.imagePath);
        if (editing && editing.id === p.id) resetForm();
        notify(`Deleted “${p.name}”.`);
      } catch (err) { notify(explain(err), "error"); btn.disabled = false; }
    }
  });
}

main();
