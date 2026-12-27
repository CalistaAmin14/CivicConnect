// Coordinates -> a short, readable address, using OpenStreetMap's free Nominatim service.
// Its usage policy: at most 1 request per second, and identify the app in the User-Agent.
// So requests go through one queue spaced 1.1 s apart, and answers are cached in memory.
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/reverse';
const MIN_GAP_MS = 1100;
const CACHE_LIMIT = 1000;

const cache = new Map();
let queue = Promise.resolve();
let lastRequestAt = 0;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Runs fn only after the previous request has finished and 1.1 s have passed since it started.
function inQueue(fn) {
  const run = queue.then(async () => {
    const wait = lastRequestAt + MIN_GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequestAt = Date.now();
    return fn();
  });
  queue = run.catch(() => {}); // one failure must not block everyone after it
  return run;
}

// "MG Road, Shivajinagar, Bengaluru" rather than the full 9-part display name.
function shortAddress(data) {
  const a = data.address ?? {};
  const parts = [
    a.road ?? a.pedestrian ?? a.footway ?? a.path,
    a.neighbourhood ?? a.suburb ?? a.quarter ?? a.city_district,
    a.city ?? a.town ?? a.village ?? a.county,
  ].filter(Boolean);
  const unique = [...new Set(parts)];
  if (unique.length > 0) return unique.join(', ');
  return (data.display_name ?? '').split(', ').slice(0, 3).join(', ');
}

async function lookUp(lat, lng) {
  const url = new URL(NOMINATIM_URL);
  url.search = new URLSearchParams({ format: 'jsonv2', lat, lon: lng, zoom: '18', addressdetails: '1' });

  let res;
  try {
    res = await fetch(url, {
      headers: { 'User-Agent': env.GEOCODER_USER_AGENT, 'Accept-Language': 'en' },
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new AppError(502, "Couldn't look up the address right now");
  }
  if (!res.ok) throw new AppError(502, "Couldn't look up the address right now");

  const data = await res.json();
  if (data.error) return ''; // e.g. a point in the sea: no address, which is fine
  return shortAddress(data);
}

export async function reverseGeocode(lat, lng) {
  // ~11 m precision: moving the pin a few metres reuses the cached answer.
  const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  if (cache.has(key)) return cache.get(key);

  const address = await inQueue(() => lookUp(lat, lng));

  cache.set(key, address);
  if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value); // drop the oldest
  return address;
}
