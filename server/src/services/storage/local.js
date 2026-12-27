// Development storage: files go to server/uploads and Express serves them at /uploads.
// Not for production: most hosts (Render included) wipe the disk on every deploy.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

export const UPLOAD_ROOT = path.resolve(import.meta.dirname, '../../../uploads');

export async function save(key, buffer) {
  const file = path.join(UPLOAD_ROOT, key);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, buffer);
  return { path: key, url: `/uploads/${key}` };
}

export async function remove(key) {
  await rm(path.join(UPLOAD_ROOT, key), { force: true });
}
