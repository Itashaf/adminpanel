import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';

// Between the password step and the code step of a Super Admin sign-in the person is NOT signed in.
// This short-lived cookie only says "this password was right, a code is still needed". It is signed
// with a key derived from JWT_SECRET (not JWT_SECRET itself), so it can never be accepted as a session
// token, and it lasts 5 minutes.
const COOKIE = 'schoolapp360_mfa';
const TTL_SECONDS = 5 * 60;

function key() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set.');
  return new TextEncoder().encode(`${process.env.JWT_SECRET}:mfa-pending`);
}

export async function setMfaPending(superAdminId) {
  const token = await new SignJWT({ purpose: 'superadmin-mfa', id: superAdminId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${TTL_SECONDS}s`)
    .sign(key());
  const store = await cookies();
  store.set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: TTL_SECONDS,
  });
}

// The Super Admin id the password step succeeded for, or null.
export async function readMfaPending() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    return payload.purpose === 'superadmin-mfa' && payload.id ? payload.id : null;
  } catch {
    return null;
  }
}

export async function clearMfaPending() {
  const store = await cookies();
  store.delete(COOKIE);
}
