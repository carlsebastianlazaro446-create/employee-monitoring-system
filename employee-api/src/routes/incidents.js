import { Router } from 'express';
import { query } from '../db.js';
import { bad, text } from '../util.js';

const router = Router();

const SELECT = `
  SELECT id,
         employee_id  AS "employeeId",
         type, severity, date, location, description,
         reported_by  AS "reportedBy",
         status,
         action_taken AS "actionTaken"
  FROM incident_reports`;

router.get('/', async (req, res) => {
  const { rows } = await query(`${SELECT} ORDER BY date DESC, id DESC`);
  res.json(rows);
});

router.post('/', async (req, res) => {
  const b = req.body ?? {};
  const location = text(b.location);
  const description = text(b.description);
  const reportedBy = text(b.reportedBy);
  if (!b.employeeId || !b.type || !b.severity || !b.date || !location || !description || !reportedBy) {
    return bad(res, 'Please fill in every field.');
  }
  const { rows } = await query(
    `INSERT INTO incident_reports (employee_id, type, severity, date, location, description, reported_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [b.employeeId, b.type, b.severity, b.date, location, description, reportedBy]
  );
  res.status(201).json((await query(`${SELECT} WHERE id = $1`, [rows[0].id])).rows[0]);
});

// body: { status, actionTaken? }  (actionTaken is kept as-is when left out)
router.patch('/:id/status', async (req, res) => {
  const { status } = req.body ?? {};
  if (!['Open', 'Investigating', 'Resolved'].includes(status)) {
    return bad(res, 'status must be Open, Investigating or Resolved.');
  }
  const action = typeof req.body.actionTaken === 'string' ? req.body.actionTaken.trim() : null;
  const { rowCount } = await query(
    'UPDATE incident_reports SET status = $1, action_taken = COALESCE($2::text, action_taken) WHERE id = $3',
    [status, action, req.params.id]
  );
  if (!rowCount) return res.status(404).json({ error: 'Incident not found.' });
  res.json((await query(`${SELECT} WHERE id = $1`, [req.params.id])).rows[0]);
});

router.delete('/:id', async (req, res) => {
  const { rowCount } = await query('DELETE FROM incident_reports WHERE id = $1', [req.params.id]);
  if (!rowCount) return res.status(404).json({ error: 'Incident not found.' });
  res.json({ ok: true });
});

export default router;
