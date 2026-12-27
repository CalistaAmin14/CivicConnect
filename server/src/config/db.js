import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

// Atlas "mongodb+srv://" addresses need a DNS SRV lookup. Some routers, ISPs and campus
// networks refuse those lookups ("querySrv ECONNREFUSED"), so if that happens we retry
// once using public DNS servers.
const PUBLIC_DNS = ['1.1.1.1', '8.8.8.8'];

const isSrvLookupError = (err) => err?.syscall === 'querySrv' || err?.syscall === 'queryTxt';

export async function connectDB() {
  mongoose.set('strictQuery', true);
  const options = { dbName: env.MONGODB_DB_NAME, serverSelectionTimeoutMS: 10_000 };

  try {
    await mongoose.connect(env.MONGODB_URI, options);
  } catch (err) {
    if (!isSrvLookupError(err)) throw err;
    console.warn(
      `This network's DNS could not look up the Atlas address (${err.code}). ` +
        `Retrying with public DNS (${PUBLIC_DNS.join(', ')})...`,
    );
    dns.setServers(PUBLIC_DNS);
    await mongoose.connect(env.MONGODB_URI, options);
  }

  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}

export async function disconnectDB() {
  await mongoose.disconnect();
}

// Turns a connection failure into a hint about what to fix.
export function connectionHint(err) {
  if (isSrvLookupError(err)) {
    return (
      "This computer can't resolve the Atlas address, even through public DNS. Set the network " +
      "adapter's DNS to 8.8.8.8 and 1.1.1.1, or try a different network (a phone hotspot works)."
    );
  }
  if (/auth/i.test(err?.message ?? '')) {
    return (
      'Atlas rejected the username or password in MONGODB_URI (server/.env). Remove the < > ' +
      'around the password, and write special characters URL-encoded, for example @ as %40.'
    );
  }
  return "Check MONGODB_URI in server/.env, and that this computer's IP is allowed in Atlas > Network Access.";
}
