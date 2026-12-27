// One interface, two places to keep files. The rest of the app only calls these two
// functions and never knows which driver is behind them (set STORAGE_DRIVER in .env).
//   saveFile(key, buffer, contentType) -> { path, url }
//   removeFile(path)
import { env } from '../../config/env.js';

const driver =
  env.STORAGE_DRIVER === 'firebase' ? await import('./firebase.js') : await import('./local.js');

export const saveFile = driver.save;
export const removeFile = driver.remove;
