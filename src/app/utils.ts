/** Builds 1-2 uppercase initials from a full name. */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase() || '?';
}

/** Converts an image URL/data-URL to a CSS background-image value. */
export function bgImage(url: string | null): string | null {
  return url ? `url("${url}")` : null;
}

/** Formats a status/severity label as a CSS badge class. */
export function badgeClass(label: string): string {
  return 'badge ' + label.toLowerCase().replace(/\s+/g, '-');
}

/** Crops an image file to a centered square JPEG data URL. */
export async function squareAvatar(file: File, size = 256): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not create an image canvas.');

    ctx.drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      size,
      size
    );
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    bitmap.close();
  }
}
