import { readFile } from 'node:fs/promises';
import { pool } from './db.js';

const { rows } = await pool.query('SELECT 1 FROM employees LIMIT 1');
if (rows.length) {
  console.log('The database already has employees, so demo data was skipped.');
} else {
  await pool.query(await readFile(new URL('../demo.sql', import.meta.url), 'utf8'));
  console.log('Demo employees, attendance, leaves and incidents added.');
}
await pool.end();
