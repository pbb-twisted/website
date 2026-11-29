/* Twisted Loops — product photo checks and compression (used by admin.js)

   Every photo is decoded and redrawn on a canvas before upload. That:
   - shrinks phone photos (often 4–8 MB) to roughly 150–400 KB,
   - converts them to WebP (JPEG on browsers that can't write WebP),
   - strips hidden metadata such as the GPS location of your home,
   - guarantees the uploaded file really is an image (anything that isn't
     fails to decode and is rejected).
   storage.rules checks type and size again on Google's side. */

export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_INPUT_BYTES = 15 * 1024 * 1024;   // what we accept from the picker
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;   // must match storage.rules

/** Returns an error message, or "" if the file can be used. */
export function checkImageFile(file) {
  if (!file) return "Choose a photo first.";
  if (!ACCEPTED_TYPES.includes(file.type)) return "Please use a JPG, PNG or WebP photo.";
  if (file.size > MAX_INPUT_BYTES) return "That photo is over 15 MB. Please pick a smaller one.";
  return "";
}

async function decode(file) {
  if ("createImageBitmap" in window) {
    try { return await createImageBitmap(file); } catch (e) { /* fall back below */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/** Resize so the long edge is at most maxEdge, re-encode, stay under MAX_UPLOAD_BYTES. */
export async function compressImage(file, { maxEdge = 1600, quality = 0.82 } = {}) {
  let source;
  try { source = await decode(file); }
  catch (e) { throw new Error("This file couldn't be read as an image."); }

  const w0 = source.width, h0 = source.height;
  if (!w0 || !h0) throw new Error("This file couldn't be read as an image.");

  let edge = maxEdge, q = quality, blob = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const scale = Math.min(1, edge / Math.max(w0, h0));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w0 * scale);
    canvas.height = Math.round(h0 * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#f7f2ec";                 // transparent PNGs get the card colour, not black
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

    blob = await toBlob(canvas, "image/webp", q);
    if (!blob || blob.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg", q);
    if (blob && blob.size <= MAX_UPLOAD_BYTES) break;
    edge = Math.round(edge * 0.8);
    q = Math.max(0.5, q - 0.1);
  }
  if (typeof source.close === "function") source.close();
  if (!blob || blob.size > MAX_UPLOAD_BYTES) throw new Error("Couldn't make this photo small enough. Try another one.");
  return blob;
}
