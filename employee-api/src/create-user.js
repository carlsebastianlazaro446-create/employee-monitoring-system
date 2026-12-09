import { hashPassword } from './auth.js';
import { pool } from './db.js';
import { EMAIL_RE } from './util.js';

const [emailArg, name, role, password] = process.argv.slice(2);
const email = (emailArg ?? '').trim().toLowerCase();

if (!EMAIL_RE.test(email) || !name || !['Administrator', 'HR'].includes(role) || (password ?? '').length < 8) {
  console.log('Usage: npm run user:add -- <email> "<Full Name>" <Administrator|HR> <password, 8+ characters>');
  process.exit(1);
}

try {
  await pool.query(
    'INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, $3, $4)',
    [email, await hashPassword(password), name, role]
  );
  console.log(`Created ${role} account for ${email}.`);
} catch (err) {
  console.log(err.code === '23505' ? 'That email already has an account.' : err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
