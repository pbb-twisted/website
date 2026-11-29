# Firebase setup — Twisted Loops

This connects the website to Firebase so you can add products from
`admin.html` instead of editing code. It takes about 30 minutes.

| Firebase service | What it does here |
| --- | --- |
| **Authentication** (email + password) | Lets only you into `admin.html` |
| **Cloud Firestore** | Stores product details (`products` collection) |
| **Cloud Storage** | Stores product photos |

> **Important: Cloud Storage needs the Blaze (pay-as-you-go) plan.**
> Since 3 February 2026, projects on the free Spark plan can't use Cloud
> Storage at all. Blaze still includes a no-cost allowance: 5 GB of photos,
> 5,000 uploads and 50,000 downloads a month, but **only if the bucket is in
> a US region** (`us-central1`, `us-east1` or `us-west1`). Our photos are
> compressed to roughly 50–400 KB, so 5 GB is about 15,000+ photos. A shop
> our size should cost ₹0, but Blaze needs a card on file, so set the budget
> alert in step 6.
> Firestore and Authentication stay inside their free quotas
> (Firestore: 50,000 reads and 20,000 writes per day, 1 GiB stored).

---

## 1. Create the project

1. Go to <https://console.firebase.google.com> and sign in with the
   business Google account (pbbeenutwistedloops@gmail.com).
2. **Create a project**, name it `twisted-loops`. Google Analytics is
   optional (you can switch it off).

## 2. Register the website and copy the config

1. On the project home page click the **web icon `</>`**.
2. App nickname: `website`. Leave "Firebase Hosting" unticked (we use
   GitHub Pages). Click **Register app**.
3. You'll see a `firebaseConfig = { ... }` block. Copy the six values into
   [`js/firebase-config.js`](js/firebase-config.js):

   ```js
   export const firebaseConfig = {
     apiKey: "AIza...",
     authDomain: "twisted-loops.firebaseapp.com",
     projectId: "twisted-loops",
     storageBucket: "twisted-loops.firebasestorage.app",
     messagingSenderId: "1234567890",
     appId: "1:1234567890:web:abc123"
   };
   ```

   These values are safe to publish; every Firebase website has them in its
   code. The security rules in step 5 and 7 are what protect your data.
   Never paste a **service account** / **private key** JSON anywhere in the
   website.

## 3. Turn on email + password sign-in and create your admin account

1. **Build → Authentication → Get started**.
2. **Sign-in method** tab → **Email/Password** → switch on the first toggle
   (leave "Email link" off) → **Save**.
3. **Users** tab → **Add user** → your email and a strong, unique password
   (16+ characters; a password manager helps).
4. In the users list, copy the **User UID** (a long code like
   `x7Gk2...`). You need it in three places:
   - `js/firebase-config.js` → `ADMIN_UIDS: ["x7Gk2..."]`
   - `firestore.rules` → replace `REPLACE_WITH_ADMIN_UID`
   - `storage.rules` → replace `REPLACE_WITH_ADMIN_UID`
5. **Settings** tab → **Authorized domains** → **Add domain** for each:
   - `twistedloops.co.in`
   - `www.twistedloops.co.in`
   - `pbb-twisted.github.io`
   (`localhost` is already there, for testing on your computer.)
6. Optional but recommended: in **Settings → User actions**, if you see it,
   untick **Enable create (sign-up)** so nobody else can make an account.
   Even without this, the rules refuse every account except your UID.

## 4. Create the Firestore database

1. **Build → Firestore Database → Create database**.
2. Location: **`asia-south1` (Mumbai)** is closest to your customers.
   The location can't be changed later.
3. Choose **Start in production mode** → **Create**.

## 5. Publish the Firestore rules

1. Firestore Database → **Rules** tab.
2. Delete everything there and paste the whole of
   [`firestore.rules`](firestore.rules) (with your UID filled in).
3. **Publish**.

## 6. Upgrade to Blaze and set a budget alert

1. Bottom-left of the console: **Spark → Upgrade** → **Blaze**.
2. Create or pick a Cloud Billing account and add a card (Indian cards
   may ask you to approve an e-mandate).
3. When asked, set a **budget**, e.g. ₹100/month. Or later: Google Cloud
   console → **Billing → Budgets & alerts → Create budget** with email
   alerts at 50%, 90% and 100%.

   A budget sends you emails; it does **not** stop charges by itself. If you
   ever get an alert, check **Usage and billing** in the Firebase console.

## 7. Create Cloud Storage and publish its rules

1. **Build → Storage → Get started**.
2. Location: **`us-central1`** (or `us-east1` / `us-west1`). This is what
   keeps photo storage inside the no-cost allowance. It can't be changed
   later. Photos still load fast in India because browsers cache them for a
   year.
3. **Start in production mode** → **Create**.
4. **Rules** tab → paste the whole of [`storage.rules`](storage.rules)
   (with your UID filled in) → **Publish**.

## 8. Check the rules in the Rules Playground

In **Firestore → Rules → Rules Playground**:

| Simulation | Expected |
| --- | --- |
| `get` on `/products/test`, not signed in | ✅ Allowed (shop is public) |
| `create` on `/products/test`, not signed in | ❌ Denied |
| `create` on `/products/test`, authenticated with a **different** UID | ❌ Denied |
| `delete` on `/products/test`, authenticated with **your** UID | ✅ Allowed |

Do the same in **Storage → Rules → Rules Playground** for
`products/abc/123.webp`.

## 9. Publish and try it

1. Commit the filled-in `js/firebase-config.js` (it's safe, see step 2) and
   merge the pull request. GitHub Pages updates in a minute or two.
2. Open <https://twistedloops.co.in/admin.html>, sign in, and add a product
   with a photo.
3. Open <https://twistedloops.co.in/shop.html> in another tab. The product
   appears without refreshing. Mark it sold out in admin and watch the shop
   update.

`admin.html` isn't linked from the site and is hidden from search engines,
but treat the address as public: the password and the rules are the lock.

---

## Optional hardening (later)

- **Restrict the API key to your sites**: Google Cloud console → APIs &
  Services → Credentials → "Browser key (auto created by Firebase)" →
  Application restrictions → Websites → add
  `https://twistedloops.co.in/*`, `https://www.twistedloops.co.in/*`,
  `https://pbb-twisted.github.io/*`, `http://localhost:5173/*`.
- **App Check** with reCAPTCHA Enterprise, so only your website can use
  your Firebase project.
- **Backups**: export the `products` collection regularly (we'll add a
  "download backup" button to admin next).

## Something not working?

| What you see | Likely cause |
| --- | --- |
| Shop says "coming soon" everywhere | `js/firebase-config.js` is still empty, or there are no products yet |
| Shop says "we couldn't load the shop" | Firestore rules not published, or wrong `projectId` |
| Admin says "This account can't manage the shop" | Your UID isn't in `ADMIN_UIDS` (the browser console prints the UID) |
| "Firebase refused this change" | Your UID isn't in `firestore.rules`, or it wasn't published |
| "Firebase refused the photo" | UID missing from `storage.rules`, or Storage not set up (Blaze) |
| `auth/unauthorized-domain` | Add the domain in Authentication → Settings → Authorized domains |
