import { Router } from 'express';
import { query } from '../db.js';
import { bad } from '../util.js';

const router = Router();

// { "1": 45000, "2": 38000, ... }
router.get('/salaries', async (req, res) => {
  const { rows } = await query('SELECT employee_id, monthly_salary FROM employee_salaries');
  res.json(Object.fromEntries(rows.map((r) => [r.employee_id, r.monthly_salary])));
});

router.put('/salaries/:employeeId', async (req, res) => {
  const amount = Number(req.body?.amount);
  if (!Number.isFinite(amount) || amount < 0 || amount > 10_000_000) {
    return bad(res, 'Enter a salary between 0 and 10,000,000.');
  }
  await query(
    `INSERT INTO employee_salaries (employee_id, monthly_salary) VALUES ($1, $2)
     ON CONFLICT (employee_id) DO UPDATE SET monthly_salary = EXCLUDED.monthly_salary`,
    [req.params.employeeId, amount]
  );
  res.json({ employeeId: Number(req.params.employeeId), amount });
});

router.get('/runs', async (req, res) => {
  const { rows } = await query(
    `SELECT period_key AS "key", paid_on AS "paidOn", salaries FROM payroll_runs ORDER BY period_key DESC`
  );
  res.json(rows);
});

// Marks a pay period as paid and snapshots everyone's salary at this moment
router.post('/runs', async (req, res) => {
  const key = String(req.body?.key ?? '');
  if (!/^\d{4}-(0[1-9]|1[0-2])-[12]$/.test(key)) return bad(res, 'Invalid pay period.');

  const { rows } = await query(
    `INSERT INTO payroll_runs (period_key, paid_by, salaries)
     SELECT $1::varchar, $2::int, COALESCE(jsonb_object_agg(employee_id::text, monthly_salary), '{}'::jsonb)
     FROM employee_salaries
     ON CONFLICT (period_key) DO NOTHING
     RETURNING period_key AS "key", paid_on AS "paidOn", salaries`,
    [key, req.user.id]
  );
  if (!rows.length) return res.status(409).json({ error: 'That pay period is already marked as paid.' });
  res.status(201).json(rows[0]);
});

export default router;
