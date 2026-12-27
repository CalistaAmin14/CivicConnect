// Checks that the Gemini key works and shows what the AI says about a photo.
//   npm run ai:check                      uses a drawn test image of a pothole
//   npm run ai:check -- path/to/photo.jpg  uses your own photo
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { env } from '../config/env.js';
import { aiEnabled, suggestFromPhoto } from '../services/ai.js';
import { toAnalysisImage } from '../services/images.js';

if (!aiEnabled) {
  console.error('GEMINI_API_KEY is not set in server/.env. Get a free key at https://aistudio.google.com/apikey');
  process.exit(1);
}

// A rough drawing of a pothole on a road with a yellow lane line.
const drawing = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900">
  <rect width="1200" height="900" fill="#5c6166"/>
  <rect y="690" width="1200" height="22" fill="#f4c20d"/>
  <ellipse cx="590" cy="460" rx="280" ry="150" fill="#2a2d30"/>
  <ellipse cx="575" cy="450" rx="235" ry="115" fill="#1c1e20"/></svg>`;

const path = process.argv[2];
const input = path ? await readFile(path) : await sharp(Buffer.from(drawing)).jpeg().toBuffer();

console.log(`Asking ${env.GEMINI_MODEL} about ${path ?? 'a drawn test pothole'}...`);
const started = Date.now();
try {
  const suggestion = await suggestFromPhoto(await toAnalysisImage(input));
  console.log(`Answer in ${((Date.now() - started) / 1000).toFixed(1)} s:`);
  console.log(JSON.stringify(suggestion, null, 2));
} catch (err) {
  console.error(`Failed: ${err.status ? `HTTP ${err.status} ` : ''}${err.message}`);
  if (err.status === 400 || err.status === 404) console.error('Check GEMINI_MODEL: the model name may have changed.');
  if (err.status === 401 || err.status === 403) console.error('Check GEMINI_API_KEY.');
  if (err.status === 429) console.error('Rate limit reached: wait a minute, or check your quota in Google AI Studio.');
  process.exitCode = 1;
}
