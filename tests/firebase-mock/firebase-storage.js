// Test double for firebase-storage.js. Enforces the same limits as storage.rules.
const S = window.__fb;
export const getStorage = () => ({});
export const ref = (st, path) => ({ fullPath: path });
export function uploadBytesResumable(r, blob, meta) {
  const handlers = {};
  const task = {
    snapshot: { ref: r, bytesTransferred: 0, totalBytes: blob.size },
    on(evt, progress, error, complete) {
      setTimeout(() => {
        const ok = S.user && S.user.uid === "admin-uid" && blob.size < 2 * 1024 * 1024 && /^image\/(jpeg|png|webp)$/.test(meta.contentType);
        if (!ok) { const e = new Error("unauthorized"); e.code = "storage/unauthorized"; error(e); return; }
        task.snapshot.bytesTransferred = blob.size / 2; progress(task.snapshot);
        setTimeout(() => {
          task.snapshot.bytesTransferred = blob.size; progress(task.snapshot);
          S.files[r.fullPath] = { size: blob.size, type: meta.contentType, cacheControl: meta.cacheControl };
          S.progressSeen = true;
          complete();
        }, 60);
      }, 30);
    }
  };
  return task;
}
export async function getDownloadURL(r) {
  return "https://firebasestorage.googleapis.com/v0/b/test.firebasestorage.app/o/" + encodeURIComponent(r.fullPath) + "?alt=media&token=t";
}
export async function deleteObject(r) {
  if (!S.files[r.fullPath]) { const e = new Error("nf"); e.code = "storage/object-not-found"; throw e; }
  delete S.files[r.fullPath];
}
