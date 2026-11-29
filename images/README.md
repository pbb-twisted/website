# Images

Brand files (keep these here):

- `logo-mark.svg` — heart-yarn logo
- `favicon.svg` — browser tab icon
- `og-image.jpg` — link preview for WhatsApp, Instagram and other apps

## Product photos

Product photos are now uploaded from **`admin.html`** and stored in
Firebase Storage (see `FIREBASE_SETUP.md`). You don't need to put them in
this folder. The admin page resizes and compresses each photo for you.

The category folders below are kept for **site photos** you might add
later (e.g. a homepage banner per collection). Each matches a shop tab:

| Folder | Shop tab | Category value |
| --- | --- | --- |
| `bags/` | bags | `bags` |
| `dresses/` | dresses | `dresses` |
| `hair-accessories/` | hair accessories | `hair-accessories` |
| `bouquets/` | bouquets | `bouquets` |
| `greeting-cards/` | greeting cards | `greeting-cards` |
| `keychains/` | keychains | `keychains` |
| `stationery-items/` | stationery items | `stationery` |
| `baby-products/` | baby products | `baby` |
| `festive-decor/` | festive decor | `festive-decor` |
| `home-decor/` | home decor | `home` |
| `pouches/` | pouches | `pouches` |

### Photo tips (for uploads too)

- **Use a portrait shape (4:5)**, about 1200 × 1500 pixels. The shop cards are this shape.
- **Photograph on a plain, light background in daylight**, so all products look consistent.
- **Name files in lowercase with dashes**, e.g. `sage-tote-1.jpg`, if you add any here.
