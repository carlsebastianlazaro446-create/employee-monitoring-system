import { Router } from 'express';
import { TZ, query } from '../db.js';
import { bad } from '../util.js';

const router = Router();

// "Now" in the company's time zone (the database server may be set to a different one).
// Used only in queries where $2 is the time zone.
const NOW_LOCAL = `(now() AT TIME ZONE $2::text)`;

// Times look like '08:45 AM', which is what the Angular app expects
const SELECT = `
  SELECT employee_id AS "employeeId",
         date,
         to_char(date + time_in,  'HH12:MI AM') AS "timeIn",
         to_char(date + time_out, 'HH12:MI AM') AS "timeOut"
  FROM attendance`;

// GET /api/attendance, or ?date=2026-10-25, or ?month=2026-10
router.get('/', async (req, res) => {
  const { rows } = await query(
    `${SELECT}
     WHERE ($1::date IS NULL OR date = $1::date)
       AND ($2::text IS NULL OR to_char(date, 'YYYY-MM') = $2)
     ORDER BY date DESC, employee_id`,
    [req.query.date ?? null, req.query.month ?? null]
  );
  res.json(rows);
});

router.post('/clock-in', async (req, res) => {
  const { employeeId } = req.body ?? {};
  if (!employeeId) return bad(res, 'employeeId is required.');

  await query(
    `INSERT INTO attendance (employee_id, date, time_in)
     VALUES ($1, ${NOW_LOCAL}::date, date_trunc('second', ${NOW_LOCAL})::time)
     ON CONFLICT (employee_id, date) DO NOTHING`,
    [employeeId, TZ]
  );
  const { rows } = await query(`${SELECT} WHERE employee_id = $1 AND date = ${NOW_LOCAL}::date`, [employeeId, TZ]);
  res.status(201).json(rows[0]);
});

router.post('/clock-out', async (req, res) => {
  const { employeeId } = req.body ?? {};
  if (!employeeId) return bad(res, 'employeeId is required.');

  await query(
    `UPDATE attendance SET time_out = date_trunc('second', ${NOW_LOCAL})::time
     WHERE employee_id = $1 AND date = ${NOW_LOCAL}::date AND time_out IS NULL`,
    [employeeId, TZ]
  );
  const { rows } = await query(`${SELECT} WHERE employee_id = $1 AND date = ${NOW_LOCAL}::date`, [employeeId, TZ]);
  if (!rows.length) return res.status(404).json({ error: 'This employee has not clocked in today.' });
  res.json(rows[0]);
});

export default router;
