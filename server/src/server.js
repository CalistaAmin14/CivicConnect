import { app } from './app.js';
import { env } from './config/env.js';
import { connectDB, connectionHint } from './config/db.js';

try {
  await connectDB();
} catch (err) {
  console.error('\nCould not connect to MongoDB:', err.message);
  console.error(`${connectionHint(err)}\n`);
  process.exit(1);
}

const server = app.listen(env.PORT, () => {
  console.log(`CivicConnect API running on http://localhost:${env.PORT}`);
});

// Keep idle connections open longer than the proxy in front of us (Vite in development,
// the host's load balancer in production). Otherwise the proxy can reuse a connection at
// the moment the server closes it, and the request fails with "ECONNRESET".
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;
