// Photo helpers for the report form. Both run in the browser, before anything is uploaded.

export const ACCEPTED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_PHOTO_MB = 10;

// GPS position saved in the photo by the camera, or null.
// Note: many phones remove the location when a photo is picked from the gallery in a
// browser, so this works best for photos copied straight from a camera or phone.
export async function readPhotoGps(file) {
  try {
    const exifr = await import('exifr'); // loaded only when someone picks a photo
    const gps = await (exifr.gps ?? exifr.default.gps)(file);
    const lat = gps?.latitude;
    const lng = gps?.longitude;
    if (Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0)) {
      return { lat, lng };
    }
  } catch {
    // No EXIF data, or a format exifr can't read: not an error, we just have no location.
  }
  return null;
}

const SHRINK_ABOVE_BYTES = 1.5 * 1024 * 1024;
const MAX_SIDE = 2000;

// Phone photos are often 4-8 MB. Shrinking to 2000 px first makes the upload several times
// faster on mobile data. The server still does the final resize and checks.
export async function shrinkPhoto(file, { maxSide = MAX_SIDE, above = SHRINK_ABOVE_BYTES, quality = 0.85 } = {}) {
  if (file.size <= above) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file; // the browser couldn't decode it: send the original and let the server decide
  }
}

// A small copy for the AI suggestion: 1024 px is enough to recognise the problem, uploads in
// a moment, and (being redrawn on a canvas) carries no GPS position or other camera data.
export const analysisCopy = (file) => shrinkPhoto(file, { maxSide: 1024, above: 200 * 1024, quality: 0.8 });
