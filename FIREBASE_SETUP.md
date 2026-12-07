# Firebase setup for Twisted Loops admin panel

This is a one-time, ~10-minute setup. Once it's done, you'll log in at
`twistedloops.co.in/admin.html` and add products from a form — no code, no git.

## 1. Create a free Firebase project

1. Go to <https://console.firebase.google.com> and sign in with any Google account.
2. Click **Add project** → name it **`twistedloops`** → *Continue*.
3. **Disable** Google Analytics for now (not needed) → *Create project*.
4. Wait ~30 seconds, then click *Continue*.

## 2. Add a web app

1. On the project home, click the **`</>`** (Web) icon.
2. App nickname: **`twistedloops-web`** → *Register app*.
3. Firebase will show a `firebaseConfig` snippet. **Copy the six values** — you need them in a minute.
4. Click *Continue to console*.

## 3. Enable Authentication

1. Left sidebar → **Build → Authentication** → *Get started*.
2. Under *Sign-in method*, click **Email/Password** → **Enable** the first toggle (leave the "Email link" one off) → *Save*.
3. Go to the **Users** tab → **Add user** → enter your email and a strong password → *Add user*.

   This is the account you'll log in with at `/admin.html`.

## 4. Enable Firestore (the product database)

1. Left sidebar → **Build → Firestore Database** → *Create database*.
2. **Start in production mode** → *Next*.
3. Location: **`asia-south1` (Mumbai)** — best latency for Indian visitors → *Enable*.
4. Once the DB is created, go to the **Rules** tab and replace the file with:

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /products/{productId} {
         allow read: if true;                      // anyone can see the shop
         allow write: if request.auth != null;     // only logged-in admins can edit
       }
     }
   }
   ```

   Click **Publish**.

## 5. Storage (OPTIONAL — skip for now)

> 🟡 **You can skip this step entirely.** The admin panel currently accepts **image URLs** instead of file uploads, so you don't need Firebase Storage. Just paste a link in the "product image URL" field (from imgbb.com, Instagram, Google Drive, Unsplash, etc.).
>
> Only come back to this section when you want real drag-and-drop uploads. Google now requires a billing account (Blaze plan) for Storage — see the "Enabling real uploads later" section at the bottom of this file.

## 6. Paste your config into the site

Open `js/firebase-config.js` and fill in the six values from step 2:

```javascript
window.TL_FIREBASE = {
  apiKey: "AIza...",
  authDomain: "twistedloops.firebaseapp.com",
  projectId: "twistedloops",
  storageBucket: "twistedloops.appspot.com",
  messagingSenderId: "...",
  appId: "..."
};
```

> **Note:** These values are **safe** to commit to a public GitHub repo. Firebase enforces security through Auth + the rules you set above, not by hiding the API key.

Commit and push:

```bash
git add js/firebase-config.js
git commit -m "Connect Firebase"
git push
```

GitHub Pages will redeploy in ~30 seconds.

## 7. Authorize your custom domain

Firebase Auth will reject logins from unknown domains by default.

1. In the Firebase console → **Authentication → Settings → Authorized domains**.
2. Add **`twistedloops.co.in`** (click *Add domain*).
3. `localhost` is already there, so local testing will also work.

## 8. First login

1. Visit <https://twistedloops.co.in/admin.html>.
2. Sign in with the email/password you created in step 3.
3. Click **+ add new product**, fill in the form, drop an image, save.
4. Open <https://twistedloops.co.in/shop.html> in another tab — your new product appears within a second.

## Troubleshooting

- **"Firebase not configured" card shows up** — step 6 didn't save, or the push didn't go through yet. Check that `apiKey` in `js/firebase-config.js` is not empty.
- **Login fails with "auth/unauthorized-domain"** — do step 7.
- **Save fails with "permission-denied"** — your Firestore or Storage rules in steps 4/5 aren't published; re-check and hit *Publish*.
- **Images don't load on the shop** — the Storage rules might still be set to deny reads. Check `allow read: if true;` is there.

## Managing admins

To add another admin later, go back to **Authentication → Users → Add user**.
To revoke access: same page, click the three-dot menu on a user → *Delete account*.

## Costs

Firebase free tier (as of 2025):

- Firestore: 50k reads/day, 20k writes/day, 1 GB storage — well above what a small shop needs.
- Storage: 5 GB data, 1 GB/day bandwidth.
- Authentication: 50k monthly active users.

For reference, a shop with 100 products and 1,000 visitors/day uses about 2% of the free tier.

---

## Enabling real file uploads later (optional)

Right now the admin panel asks for an **image URL** (paste a link). When you're ready to let admins drag-and-drop files from their computer instead, you have two options:

### Option 1 — Firebase Storage (requires upgrading to Blaze)

1. Go to **Project settings → Usage and billing → Modify plan** → choose **Blaze (pay-as-you-go)** and add a credit card.
2. Set a **budget alert**: *Billing → Budgets & alerts → Create budget* → amount ₹100/month, alerts at 50% / 90% / 100%. This emails you well before anything costs money.
3. Now do the original step 5: **Build → Storage → Get started** → start in production mode → location `asia-south1` → publish the Storage rules:

   ```
   rules_version = '2';
   service firebase.storage {
     match /b/{bucket}/o {
       match /product-images/{file=**} {
         allow read: if true;
         allow write: if request.auth != null
                      && request.resource.size < 5 * 1024 * 1024
                      && request.resource.contentType.matches('image/.*');
       }
     }
   }
   ```

4. Ask me to switch the admin page to use Firebase Storage — it's a 10-line code change.

Free tier is 5 GB storage and 1 GB/day bandwidth, so a small shop stays well under any charge.

### Option 2 — Cloudinary (no credit card, nicer image CDN)

1. Sign up at <https://cloudinary.com> with just an email (no card).
2. In the dashboard, create an **unsigned upload preset**: *Settings → Upload → Upload presets → Add upload preset → Signing mode: Unsigned → Save*.
3. Copy your **cloud name** and the **preset name**, send them to me.
4. I'll flip the admin uploader to Cloudinary — same drag-drop UX, no billing account needed. Free tier is 25 GB storage and 25 GB/month bandwidth.
