import { Router } from 'express';
import {
  COOKIE, clearFailures, hashPassword, isLockedOut, recordFailure,
  requireAuth, startSession, verifyPassword,
} from '../auth.js';
import { query } from '../db.js';
import { EMAIL_RE, PHONE_RE, bad, isImageDataUrl } from '../util.js';

const router = Router();

// Checked against when the email doesn't exist, so response time doesn't reveal which emails are real
const DUMMY_HASH = await hashPassword('not-a-real-password');

const payload = async (id) =>
  (
    await query(
      `SELECT id, name, email, role, phone, avatar, created_at AS "memberSince"
       FROM users WHERE id = $1`,
      [id]
    )
  ).rows[0];

router.post('/login', async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const remember = req.body?.remember === true;
  const key = `${req.ip}|${email}`;

  if (isLockedOut(key)) {
    return res.status(429).json({ error: 'Too many failed attempts. Please try again in a few minutes.' });
  }

  const { rows } = await query('SELECT id, password_hash FROM users WHERE email = $1', [email]);
  const ok = await verifyPassword(password, rows[0]?.password_hash ?? DUMMY_HASH);

  if (!rows.length || !ok) {
    recordFailure(key);
    return res.status(401).json({ error: 'Incorrect email or password.' });
  }

  clearFailures(key);
  await query('DELETE FROM sessions WHERE expires_at < now()'); // tidy up old sessions
  await startSession(res, rows[0].id, remember);
  res.json(await payload(rows[0].id));
});

router.post('/logout', async (req, res) => {
  if (req.sessionHash) await query('DELETE FROM sessions WHERE token_hash = $1', [req.sessionHash]);
  res.clearCookie(COOKIE, { path: '/' });
  res.json({ ok: true });
});

router.get('/me', requireAuth, async (req, res) => {
  res.json(await payload(req.user.id));
});

// Send only the fields you want to change. avatar: null removes the photo.
router.put('/me', requireAuth, async (req, res) => {
  const b = req.body ?? {};
  const { rows } = await query('SELECT name, email, phone, avatar FROM users WHERE id = $1', [req.user.id]);
  const cur = rows[0];

  const name = 'name' in b ? String(b.name).trim() : cur.name;
  const email = 'email' in b ? String(b.email).trim().toLowerCase() : cur.email;
  const phone = 'phone' in b ? String(b.phone).trim() : cur.phone;
  const avatar = 'avatar' in b ? b.avatar : cur.avatar;

  if (!name || name.length > 100) return bad(res, 'Please enter your name.');
  if (!EMAIL_RE.test(email)) return bad(res, 'Please enter a valid email address.');
  if (phone && !PHONE_RE.test(phone)) return bad(res, 'Please enter a valid phone number.');
  if (avatar !== null && !isImageDataUrl(avatar)) return bad(res, 'That image is not valid or is too large.');

  await query('UPDATE users SET name = $1, email = $2, phone = $3, avatar = $4 WHERE id = $5', [
    name, email, phone, avatar, req.user.id,
  ]);
  res.json(await payload(req.user.id));
});

router.post('/change-password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    return bad(res, 'The new password must be at least 8 characters.');
  }
  const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [req.user.id]);
  if (!(await verifyPassword(String(currentPassword ?? ''), rows[0].password_hash))) {
    return bad(res, 'Your current password is incorrect.');
  }
  await query('UPDATE users SET password_hash = $1 WHERE id = $2', [await hashPassword(newPassword), req.user.id]);
  // Sign out every other device
  await query('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [req.user.id, req.sessionHash]);
  res.json({ ok: true });
});

export default router;
