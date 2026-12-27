// Production storage: Firebase Storage (a Google Cloud Storage bucket) via the Admin SDK.
// Needs FIREBASE_SERVICE_ACCOUNT_PATH (the service account JSON downloaded from Firebase,
// never committed) and FIREBASE_STORAGE_BUCKET (e.g. my-project.firebasestorage.app).
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { cert, initializeApp } from 'firebase-admin/app';
import { getStorage } from 'firebase-admin/storage';
import { env } from '../../config/env.js';

let bucket;

function getBucket() {
  if (!bucket) {
    const serviceAccount = JSON.parse(readFileSync(env.FIREBASE_SERVICE_ACCOUNT_PATH, 'utf8'));
    const app = initializeApp({
      credential: cert(serviceAccount),
      storageBucket: env.FIREBASE_STORAGE_BUCKET,
    });
    bucket = getStorage(app).bucket();
  }
  return bucket;
}

export async function save(key, buffer, contentType) {
  const b = getBucket();
  // A download token makes a stable public URL, the same kind the Firebase web SDK's
  // getDownloadURL() returns, without opening up the bucket's security rules.
  const token = randomUUID();
  await b.file(key).save(buffer, {
    resumable: false,
    contentType,
    metadata: {
      cacheControl: 'public, max-age=31536000, immutable',
      metadata: { firebaseStorageDownloadTokens: token },
    },
  });
  const url =
    `https://firebasestorage.googleapis.com/v0/b/${b.name}/o/` +
    `${encodeURIComponent(key)}?alt=media&token=${token}`;
  return { path: key, url };
}

export async function remove(key) {
  await getBucket().file(key).delete({ ignoreNotFound: true });
}
