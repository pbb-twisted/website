# Images

Brand files (keep these here):

- `logo-mark.svg` — heart-yarn logo
- `favicon.svg` — browser tab icon
- `og-image.jpg` — link preview for WhatsApp, Instagram and other apps

## Product photos

Put each product photo in the folder for its shop collection:

| Folder | Shop tab | Category to use in `js/products.js` |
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

### Tips

- **Name files in lowercase with dashes**, e.g. `sage-tote-1.jpg`. Avoid spaces and capital letters, because web addresses are case-sensitive.
- **Use a portrait shape (4:5)**, about 1200 × 1500 pixels. The shop cards are this shape.
- **Save as JPG or WebP under about 300 KB**, so pages load quickly on phones.
- **Photograph on a plain, light background in daylight**, so all products look consistent.

Then point the product at its photo in `js/products.js`:

```js
{
  id: "tl-sage-tote",
  name: "Sage Everyday Tote",
  price: 1899,
  category: "bags",
  image: "images/bags/sage-tote-1.jpg",
  description: "..."
}
```

A product without an `image` shows the Twisted Loops logo with "photo coming soon".
