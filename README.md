# Twisted Loops

A small static website for **twistedloops.co.in** — home, shop, and about pages with a cart + Razorpay checkout.

## Quick start

It's plain HTML/CSS/JS. Just open `index.html` in a browser, or run any static server:

```bash
# any of these work from the project root
python3 -m http.server 5173
# or
npx serve .
```

Then visit <http://localhost:5173>.

## Project structure

```
/
├── index.html           # Home
├── shop.html            # Shop (category tabs + live product grid)
├── about.html           # About
├── admin.html           # Studio admin: sign in, add/edit/delete products
├── css/style.css        # Site styling
├── css/admin.css        # Admin styling
├── js/
│   ├── config.js        # Edit: Razorpay key + brand info
│   ├── firebase-config.js # Edit: Firebase project settings + admin UID
│   ├── firebase.js      # Loads the Firebase SDK (pinned version)
│   ├── store.js         # Live products from Firestore
│   ├── products.js      # Shop tabs, price format, safety helpers
│   ├── cart.js          # Cart + checkout logic
│   ├── shop.js          # Shop page rendering + tabs
│   ├── admin.js         # Admin page logic
│   ├── image-tools.js   # Photo compression before upload
│   └── main.js          # Shared UI (nav, year)
├── firestore.rules      # Database security rules (paste into Firebase)
├── storage.rules        # Photo storage security rules (paste into Firebase)
├── FIREBASE_SETUP.md    # Step-by-step Firebase setup
├── tests/               # Automated browser tests
└── images/              # Brand files and optional site photos
```

## Edit your products

Products live in Firebase. Open `/admin.html`, sign in, and use the form
to add a piece (photo, name, price, category, description, in stock).
The inventory list lets you edit, mark sold out or delete. Changes appear
on the shop page straight away. First-time setup: see
[FIREBASE_SETUP.md](FIREBASE_SETUP.md).

To add or rename a shop tab, edit `window.SHOP_TABS` in `js/products.js`;
the admin category list follows it.

## Run the tests

```bash
python3 -m http.server 5173 &
node tests/firebase.test.cjs
```

The tests use fake Firebase modules (`tests/firebase-mock/`), so they need
no Firebase project or internet.

## Set up payments (Razorpay)

Razorpay is the easiest India-first option. Both test and live keys are supported.

1. Sign up at <https://dashboard.razorpay.com> and complete KYC.
2. Go to **Settings → API Keys** and generate a key.
3. Open `js/config.js` and paste your **Key ID**:

   ```js
   razorpayKeyId: "rzp_test_XXXXXXXXXXXX"
   ```

4. Reload the site and add something to the bag → the checkout will open.

### Test cards

In **test mode** you can use:

- Card: `4111 1111 1111 1111`
- Expiry: any future date · CVV: any 3 digits · OTP: any 6 digits

### Going live (recommended)

For production you should create a Razorpay **Order** on a server using your **Key Secret** and pass its `order_id` into the checkout. This prevents clients from tampering with the amount.

A minimal Node/Express endpoint looks like:

```js
import Razorpay from "razorpay";
const rzp = new Razorpay({ key_id: process.env.RZP_KEY_ID, key_secret: process.env.RZP_KEY_SECRET });

app.post("/api/orders", async (req, res) => {
  const order = await rzp.orders.create({
    amount: req.body.amount, // paise
    currency: "INR",
    receipt: "tl_" + Date.now(),
  });
  res.json(order);
});
```

Then in `js/cart.js` inside `openCheckout()`, fetch `/api/orders` first and pass `order_id: order.id` into the `options` object. Also verify `razorpay_signature` in your webhook before shipping the order.

If you'd prefer not to run a server at all, two simpler alternatives:

- **Razorpay Payment Button** — generate a per-product button in your dashboard and paste its embed code into the shop card. Good for a handful of SKUs.
- **Razorpay Payment Links** — generate a link per order and email it to the customer manually. Great for made-to-order items with variable shipping.

## Deploy

Any static host works since there's no backend. Easiest options:

- **Netlify / Vercel** — drag the folder into the dashboard, point `twistedloops.co.in` at the generated domain.
- **Cloudflare Pages** — connect a git repo and deploy on push.
- **GitHub Pages** — push to `main`, enable Pages on the repo.

Make sure to also:

- Add a `favicon.ico` to the root.
- Replace `og:image` and SEO meta tags with your real brand photography.
- Add Google Analytics / Plausible if you want visitor stats.

## Credits

Built as a static site inspired by minimal fashion-studio layouts. Typography uses Playfair Display, Cormorant Garamond, and Jost from Google Fonts.
