import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { query } from './db.js';

const scryptAsync = promisify(scrypt);
const SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEY_LEN = 64;

export const COOKIE = 'sid';
const IS_PROD = process.env.NODE_ENV === 'production';

export const sha256 = (s) => createHash('sha256').update(s).digest('hex');

// ---------- Passwords (scrypt, salted; only the hash is stored) ----------

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, KEY_LEN, SCRYPT);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  const [scheme, saltHex, keyHex] = String(stored).split('$');
  if (scheme !== 'scrypt' || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = await scryptAsync(password, Buffer.from(saltHex, 'hex'), expected.length, SCRYPT);
  return timingSafeEqual(actual, expected);
}

// ---------- Sessions (random token in an HttpOnly cookie; only its hash is in the database) ----------

export async function startSession(res, userId, remember) {
  const token = randomBytes(32).toString('base64url');
  const days = remember ? 30 : 1;

  await query(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, now() + make_interval(days => $3::int))`,
    [sha256(token), userId, days]
  );

  res.cookie(COOKIE, token, {
    httpOnly: true,   // JavaScript in the page can't read it
    sameSite: 'lax',  // not sent on cross-site POSTs
    secure: IS_PROD,  // HTTPS only in production
    path: '/',
    ...(remember ? { maxAge: days * 24 * 60 * 60 * 1000 } : {}), // otherwise it ends with the browser session
  });
}

/** Looks up the signed-in user (if any) and puts it on req.user. */
export async function loadUser(req, res, next) {
  const token = req.cookies?.[COOKIE];
  if (token) {
    const hash = sha256(token);
    const { rows } = await query(
      `SELECT u.id, u.name, u.email, u.role
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = $1 AND s.expires_at > now()`,
      [hash]
    );
    if (rows.length) {
      req.user = rows[0]; // role is read fresh on every request
      req.sessionHash = hash;
    }
  }
  next();
}

export const requireAuth = (req, res, next) =>
  req.user ? next() : res.status(401).json({ error: 'Please sign in.' });

export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Please sign in.' });
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: 'You do not have permission to do that.' });
  }
  next();
};

// ---------- Simple login rate limit (in memory): 5 failures per 15 minutes per IP + email ----------

const failures = new Map();
const MAX_FAILURES = 5;
const WINDOW_MS = 15 * 60 * 1000;

export function isLockedOut(key) {
  const f = failures.get(key);
  if (!f) return false;
  if (Date.now() > f.resetAt) {
    failures.delete(key);
    return false;
  }
  return f.count >= MAX_FAILURES;
}

export function recordFailure(key) {
  const f = failures.get(key);
  if (!f || Date.now() > f.resetAt) failures.set(key, { count: 1, resetAt: Date.now() + WINDOW_MS });
  else f.count++;
}

export const clearFailures = (key) => failures.delete(key);
