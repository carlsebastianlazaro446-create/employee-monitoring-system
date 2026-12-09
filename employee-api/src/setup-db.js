import { readFile } from 'node:fs/promises';
import { hashPassword } from './auth.js';
import { pool } from './db.js';

await pool.query(await readFile(new URL('../schema.sql', import.meta.url), 'utf8'));
console.log('Database tables are ready.');

const { rows } = await pool.query('SELECT 1 FROM users LIMIT 1');
if (!rows.length) {
  const email = (process.env.ADMIN_EMAIL ?? '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? '';

  if (!email || password.length < 8) {
    console.log('No users yet. Set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters) in .env, then run this again.');
  } else {
    await pool.query(
      `INSERT INTO users (email, password_hash, name, role) VALUES ($1, $2, 'Administrator', 'Administrator')`,
      [email, await hashPassword(password)]
    );
    console.log(`Created administrator account: ${email}`);
  }
}

await pool.end();
