import sharp from 'sharp';
import { AppError } from '../utils/AppError.js';

const READABLE_FORMATS = new Set(['jpeg', 'png', 'webp']);

const unreadable = () =>
  new AppError(400, "That file isn't a photo we can read. Use a JPG, PNG or WebP image.", [
    { field: 'photo', message: "That file isn't a photo we can read. Use a JPG, PNG or WebP image." },
  ]);

// Checks the real file contents: the type the browser reports can be faked.
async function assertReadablePhoto(buffer) {
  let format;
  try {
    ({ format } = await sharp(buffer).metadata());
  } catch {
    throw unreadable();
  }
  if (!READABLE_FORMATS.has(format)) throw unreadable();
}

// Turns an uploaded photo into a full-size image and a thumbnail, both WebP.
// - rotates it the right way up using the camera's orientation tag
// - shrinks it: phone photos are 3-8 MB, these come out around 150-300 KB
// - removes all metadata, including the GPS position, before anything is stored
export async function processPhoto(buffer) {
  await assertReadablePhoto(buffer);

  const image = sharp(buffer).rotate();

  const full = await image
    .clone()
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true });

  const thumb = await image
    .clone()
    .resize({ width: 480, height: 360, fit: 'cover' })
    .webp({ quality: 70 })
    .toBuffer();

  return {
    full: { buffer: full.data, width: full.info.width, height: full.info.height },
    thumb: { buffer: thumb },
  };
}

// A small JPEG copy for the AI: 1024 px is plenty to recognise a pothole, and a smaller
// image makes the request faster and cheaper.
export async function toAnalysisImage(buffer) {
  await assertReadablePhoto(buffer);

  return sharp(buffer)
    .rotate()
    .resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 80 })
    .toBuffer();
}
