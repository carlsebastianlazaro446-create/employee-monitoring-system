export const EMAIL_RE = /^\S+@\S+\.\S+$/;
export const PHONE_RE = /^[\d\s+()-]{7,20}$/;
export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Trimmed string, or '' for anything that isn't a string */
export const text = (v) => (typeof v === 'string' ? v.trim() : '');

export const bad = (res, message) => res.status(400).json({ error: message });

/** Only small base64 images are accepted. This also keeps the value safe to place inside CSS url("..."). */
export function isImageDataUrl(v) {
  return (
    typeof v === 'string' &&
    v.length <= 300_000 &&
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v)
  );
}
