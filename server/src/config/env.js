import { z } from 'zod';

// Validate environment variables once, at startup. If something is missing or wrong,
// fail immediately with a clear message instead of crashing later in a random request.
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  MONGODB_URI: z.string().min(1, 'is required (MongoDB Atlas connection string)'),
  // Used even if the URI has no "/civicconnect" path, so data never lands in "test".
  MONGODB_DB_NAME: z.string().min(1).default('civicconnect'),
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters long'),

  // Where report photos are stored: "local" (server/uploads, for development) or "firebase".
  STORAGE_DRIVER: z.enum(['local', 'firebase']).default('local'),
  FIREBASE_SERVICE_ACCOUNT_PATH: z.string().optional(),
  FIREBASE_STORAGE_BUCKET: z.string().optional(),

  // AI suggestions from the photo. Without a key the app still works: people fill in the form.
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
  GEMINI_BASE_URL: z.string().optional(), // only for a proxy or a local test server
  // How sure the AI must be before its opinion can send a report to admin review (0 to 1).
  AI_CONFIDENCE_THRESHOLD: z.coerce.number().min(0).max(1).default(0.7),

  // Email (password resets, officer invites). Without SMTP_URL, emails are printed in the
  // API's terminal instead of being sent, which is all you need on your own computer.
  // Example: smtps://username:password@smtp.example.com:465
  SMTP_URL: z.string().optional(),
  EMAIL_FROM: z.string().default('CivicConnect <no-reply@civicconnect.local>'),

  // Sent to OpenStreetMap's geocoder, whose usage policy asks apps to identify themselves.
  GEOCODER_USER_AGENT: z.string().default('CivicConnect/0.1 (educational project)'),
}).superRefine((env, ctx) => {
  if (env.STORAGE_DRIVER !== 'firebase') return;
  for (const key of ['FIREBASE_SERVICE_ACCOUNT_PATH', 'FIREBASE_STORAGE_BUCKET']) {
    if (!env[key]) ctx.addIssue({ code: 'custom', path: [key], message: 'is required when STORAGE_DRIVER=firebase' });
  }
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('\nInvalid environment variables (check server/.env):');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  console.error('');
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
