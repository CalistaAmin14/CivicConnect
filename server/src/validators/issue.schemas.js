import { z } from 'zod';
import { ISSUE_CATEGORIES, ISSUE_STATUSES, SEVERITIES } from '../constants.js';

// Form fields and query strings arrive as text. An empty field must count as missing,
// not as 0 (z.coerce.number would turn "" into 0, which is a real place off Africa).
const coordinate = (min, max, message) =>
  z.preprocess(
    (value) => (value === '' || value == null ? undefined : Number(value)),
    z.number({ error: message }).min(min, message).max(max, message),
  );

const latitude = coordinate(-90, 90, 'Place the pin on the map');
const longitude = coordinate(-180, 180, 'Place the pin on the map');

// POST /api/issues (multipart form: these fields + the "photo" file)
export const createIssueSchema = z.object({
  title: z
    .string({ error: 'Give the problem a short title' })
    .trim()
    .min(5, 'Use at least 5 characters for the title')
    .max(120, 'Keep the title under 120 characters'),
  description: z.string().trim().max(2000, 'Keep the details under 2,000 characters').default(''),
  category: z.enum(ISSUE_CATEGORIES, { error: 'Choose what kind of problem this is' }),
  severity: z.enum(SEVERITIES, { error: 'Choose how serious it is' }).default('medium'),
  lat: latitude,
  lng: longitude,
  address: z.string().trim().max(300).default(''),
  // Id returned by POST /api/issues/analyze, if the AI looked at the photo first
  analysisId: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid analysis id').optional(),
  ),
});

// GET /api/issues/nearby?lat=..&lng=..&category=..
export const nearbyQuery = z.object({
  lat: latitude,
  lng: longitude,
  category: z.enum(ISSUE_CATEGORIES),
});

// POST /api/issues/analyze (multipart form: the "photo" file + an optional note)
export const analyzeSchema = z.object({
  note: z.string().trim().max(500).default(''),
});

// "minLng,minLat,maxLng,maxLat" from the map's visible area
const boundingBox = z.string().transform((value, ctx) => {
  const n = value.split(',').map(Number);
  if (n.length !== 4 || n.some(Number.isNaN)) {
    ctx.addIssue({ code: 'custom', message: 'bbox must be minLng,minLat,maxLng,maxLat' });
    return z.NEVER;
  }
  // A map panned past the date line can report longitudes beyond ±180: clamp them.
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const box = {
    minLng: clamp(n[0], -180, 180),
    minLat: clamp(n[1], -90, 90),
    maxLng: clamp(n[2], -180, 180),
    maxLat: clamp(n[3], -90, 90),
  };
  if (box.minLng >= box.maxLng || box.minLat >= box.maxLat) {
    ctx.addIssue({ code: 'custom', message: 'bbox minimums must be smaller than maximums' });
    return z.NEVER;
  }
  return box;
});

// GET /api/issues?bbox=..&status=open|resolved|all&category=..
export const listIssuesQuery = z.object({
  bbox: boundingBox.optional(),
  status: z.enum(['open', 'resolved', 'all']).default('open'),
  category: z.enum(ISSUE_CATEGORIES).optional(),
});

// GET /api/issues/mine?page=2
export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
});

// GET /api/geo/reverse?lat=..&lng=..
export const reverseGeocodeQuery = z.object({ lat: latitude, lng: longitude });

// PATCH /api/issues/:id/status (multipart form: status, comment, optional "photo")
export const updateStatusSchema = z.object({
  status: z.enum(ISSUE_STATUSES, 'Choose a status'),
  comment: z.string().trim().max(1000, 'Keep it under 1000 characters').default(''),
});

// GET /api/officer/queue?status=assigned&sort=severity&page=1
export const queueQuery = z.object({
  status: z.enum(['assigned', 'in_progress', 'resolved', 'rejected']).default('assigned'),
  sort: z.enum(['newest', 'oldest', 'severity', 'upvotes']).default('oldest'),
  page: z.coerce.number().int().min(1).max(1000).default(1),
});
