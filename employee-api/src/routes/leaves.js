import { Router } from 'express';
import { query } from '../db.js';
import { bad, text } from '../util.js';

const router = Router();

const SELECT = `
  SELECT id,
         employee_id  AS "employeeId",
         type,
         start_date   AS "startDate",
         end_date     AS "endDate",
         reason,
         status,
         requested_on AS "requestedOn"
  FROM leave_requests`;

router.get('/', async (req, res) => {
  const { rows } = await query(`${SELECT} WHERE ($1::text IS NULL OR status = $1) ORDER BY id DESC`, [
    req.query.status ?? null,
  ]);
  res.json(rows);
});

router.post('/', async (req, res) => {
  const b = req.body ?? {};
  const reason = text(b.reason);
  if (!b.employeeId || !b.type || !b.startDate || !b.endDate || !reason) {
    return bad(res, 'employeeId, type, startDate, endDate and reason are required.');
  }
  const { rows } = await query(
    `INSERT INTO leave_requests (employee_id, type, start_date, end_date, reason)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [b.employeeId, b.type, b.startDate, b.endDate, reason]
  );
  res.status(201).json((await query(`${SELECT} WHERE id = $1`, [rows[0].id])).rows[0]);
});

router.patch('/:id/status', async (req, res) => {
  const status = req.body?.status;
  if (!['Pending', 'Approved', 'Rejected'].includes(status)) {
    return bad(res, 'status must be Pending, Approved or Rejected.');
  }
  const { rowCount } = await query('UPDATE leave_requests SET status = $1 WHERE id = $2', [status, req.params.id]);
  if (!rowCount) return res.status(404).json({ error: 'Leave request not found.' });
  res.json((await query(`${SELECT} WHERE id = $1`, [req.params.id])).rows[0]);
});

export default router;
