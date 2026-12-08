import { PrismaClient } from '@prisma/client';

// Queries go through the `pg` driver (via @prisma/adapter-pg) instead of Prisma's own engine
// connection. Behind Supabase's transaction pooler (port 6543) the engine needed `pgbouncer=true`,
// which made every single read cost four round trips (BEGIN, DEALLOCATE ALL, SELECT, COMMIT). `pg`
// sends one statement per read and does not use named prepared statements, so it is safe behind the
// pooler. Measured: a plain read went from 206 ms to 50 ms, and 400 concurrent queries from 5.3 s to 1.8 s.
//
// DATABASE_URL stays the same (pooler URL, `pgbouncer=true` and `connect_timeout` are read here and
// not passed on). DB_POOL_MAX caps connections per server instance (default 5).
function createClient() {
  // A few Client Components import server libraries that import this file (lib/students.js is one).
  // The browser must never load `pg` (it needs Node's net/tls/fs), so the adapter is required only
  // here, in the server branch; client bundles drop this branch and just get Prisma's browser stub,
  // as before. The stub is never queried in the browser.
  if (typeof window !== 'undefined') return new PrismaClient();
  const { PrismaPg } = require('@prisma/adapter-pg');
  const url = new URL(process.env.DATABASE_URL);
  const connectTimeoutSeconds = Number(url.searchParams.get('connect_timeout')) || 30;
  for (const key of ['pgbouncer', 'connect_timeout', 'connection_limit', 'pool_timeout', 'schema']) {
    url.searchParams.delete(key);
  }
  const isLocal = ['localhost', '127.0.0.1', '::1'].includes(url.hostname);

  const adapter = new PrismaPg({
    connectionString: url.toString(),
    max: Number(process.env.DB_POOL_MAX) || 5,
    idleTimeoutMillis: 10000,
    // The pooler's first connection can be slow (see the connect_timeout note in the deploy docs).
    connectionTimeoutMillis: connectTimeoutSeconds * 1000,
    // Encrypted in transit. The pooler's certificate is signed by Supabase's own CA, which is not in
    // Node's default store, so the certificate itself is not verified (traffic is still encrypted).
    ...(isLocal ? {} : { ssl: { rejectUnauthorized: false } }),
  });
  return new PrismaClient({ adapter });
}

// Next.js dev's hot-reload re-evaluates this module on every edit; caching
// the client on `globalThis` (same pattern as the rest of this codebase's
// in-memory stores) avoids exhausting Postgres connections across reloads.
const prisma = globalThis.__PRISMA__ ?? (globalThis.__PRISMA__ = createClient());

export default prisma;
