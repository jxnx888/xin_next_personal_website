// Photos for the baubles. They never leave the visitor's browser: each file is
// centre-cropped to a small square JPEG and kept in localStorage, so the tree still
// has them after a reload. Share links carry the greeting only, never photos.

export const PHOTO_PX = 320;
export const MAX_FILE_BYTES = 15 * 1024 * 1024;
const STORAGE_KEY = 'xmas_tree_photos_v1';

/** A centre-cropped square JPEG data URL, small enough to keep in localStorage. */
export async function fileToPhoto(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('not-image');
  if (file.size > MAX_FILE_BYTES) throw new Error('too-large');
  const bitmap = await createImageBitmap(file);
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const c = document.createElement('canvas');
    c.width = c.height = PHOTO_PX;
    c.getContext('2d')!.drawImage(
      bitmap,
      (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side,
      0, 0, PHOTO_PX, PHOTO_PX,
    );
    return c.toDataURL('image/jpeg', 0.82);
  } finally {
    bitmap.close();
  }
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('load-failed'));
    img.src = src;
  });
}

export function readStoredPhotos(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((s): s is string => typeof s === 'string' && s.startsWith('data:image/')) : [];
  } catch {
    return [];
  }
}

/** False when storage is unavailable or full — the photos still show this visit. */
export function storePhotos(photos: string[]): boolean {
  try {
    if (photos.length) localStorage.setItem(STORAGE_KEY, JSON.stringify(photos));
    else localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
