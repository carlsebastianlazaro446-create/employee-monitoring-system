import { Router } from 'express';
import { query } from '../db.js';
import { removeFiles } from '../uploads.js';
import { EMAIL_RE, ISO_DATE_RE, PHONE_RE, bad, isImageDataUrl, text } from '../util.js';

const router = Router();
const COLS = 'id, name, email, department, position, status';
const STATUSES = ['Active', 'On Leave', 'Inactive'];

function readEmployee(body = {}) {
  const e = {
    name: text(body.name),
    email: text(body.email).toLowerCase(),
    department: text(body.department),
    position: text(body.position),
    status: body.status ?? 'Active',
  };
  let error = '';
  if (!e.name || !e.department || !e.position) error = 'Name, department and position are required.';
  else if (!EMAIL_RE.test(e.email)) error = 'Please enter a valid email address.';
  else if (!STATUSES.includes(e.status)) error = 'Status must be Active, On Leave or Inactive.';
  return { e, error };
}

router.get('/', async (req, res) => {
  const { rows } = await query(`SELECT ${COLS} FROM employees ORDER BY id`);
  res.json(rows);
});

router.post('/', async (req, res) => {
  const { e, error } = readEmployee(req.body);
  if (error) return bad(res, error);
  const { rows } = await query(
    `INSERT INTO employees (name, email, department, position, status)
     VALUES ($1, $2, $3, $4, $5) RETURNING ${COLS}`,
    [e.name, e.email, e.department, e.position, e.status]
  );
  res.status(201).json(rows[0]);
});

router.put('/:id', async (req, res) => {
  const { e, error } = readEmployee(req.body);
  if (error) return bad(res, error);
  const { rows } = await query(
    `UPDATE employees SET name = $1, email = $2, department = $3, position = $4, status = $5
     WHERE id = $6 RETURNING ${COLS}`,
    [e.name, e.email, e.department, e.position, e.status, req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'Employee not found.' });
  res.json(rows[0]);
});

router.delete('/:id', async (req, res) => {
  // Attendance, leaves, incidents, details and document rows go with it (ON DELETE CASCADE).
  // The uploaded files on disk are removed here.
  const docs = await query('SELECT stored_name FROM documents WHERE employee_id = $1', [req.params.id]);
  const { rowCount } = await query('DELETE FROM employees WHERE id = $1', [req.params.id]);
  if (!rowCount) return res.status(404).json({ error: 'Employee not found.' });
  await removeFiles(docs.rows.map((r) => r.stored_name));
  res.json({ ok: true });
});

// ---------- Profile details ----------

const DETAILS_SELECT = `
  SELECT employee_id AS "employeeId",
         COALESCE(hire_date::text, '')  AS "hireDate",
         phone,
         COALESCE(birth_date::text, '') AS "birthDate",
         gender,
         civil_status       AS "civilStatus",
         address,
         emergency_name     AS "emergencyName",
         emergency_relation AS "emergencyRelation",
         emergency_phone    AS "emergencyPhone",
         sss_no             AS "sssNo",
         philhealth_no      AS "philhealthNo",
         pagibig_no         AS "pagibigNo",
         tin,
         photo
  FROM employee_details`;

const GENDERS = ['', 'Male', 'Female', 'Other'];
const CIVIL = ['', 'Single', 'Married', 'Widowed', 'Separated'];
const ID_RE = /^[\d\s-]{0,20}$/;

async function getDetails(id) {
  const { rows } = await query(`${DETAILS_SELECT} WHERE employee_id = $1`, [id]);
  return (
    rows[0] ?? {
      employeeId: id, hireDate: '', phone: '', birthDate: '', gender: '', civilStatus: '', address: '',
      emergencyName: '', emergencyRelation: '', emergencyPhone: '',
      sssNo: '', philhealthNo: '', pagibigNo: '', tin: '', photo: null,
    }
  );
}

router.get('/:id/details', async (req, res) => {
  const exists = await query('SELECT 1 FROM employees WHERE id = $1', [req.params.id]);
  if (!exists.rows.length) return res.status(404).json({ error: 'Employee not found.' });
  res.json(await getDetails(Number(req.params.id)));
});

router.put('/:id/details', async (req, res) => {
  const b = req.body ?? {};
  const d = {
    hireDate: text(b.hireDate), birthDate: text(b.birthDate),
    gender: b.gender ?? '', civilStatus: b.civilStatus ?? '',
    phone: text(b.phone), address: text(b.address),
    emergencyName: text(b.emergencyName), emergencyRelation: text(b.emergencyRelation), emergencyPhone: text(b.emergencyPhone),
    sssNo: text(b.sssNo), philhealthNo: text(b.philhealthNo), pagibigNo: text(b.pagibigNo), tin: text(b.tin),
    photo: b.photo ?? null,
  };

  if ((d.hireDate && !ISO_DATE_RE.test(d.hireDate)) || (d.birthDate && !ISO_DATE_RE.test(d.birthDate))) {
    return bad(res, 'Invalid date.');
  }
  if (!GENDERS.includes(d.gender) || !CIVIL.includes(d.civilStatus)) return bad(res, 'Invalid gender or civil status.');
  if ((d.phone && !PHONE_RE.test(d.phone)) || (d.emergencyPhone && !PHONE_RE.test(d.emergencyPhone))) {
    return bad(res, 'Please enter a valid phone number.');
  }
  if (![d.sssNo, d.philhealthNo, d.pagibigNo, d.tin].every((v) => ID_RE.test(v))) {
    return bad(res, 'ID numbers can only contain digits, spaces and dashes.');
  }
  if (d.photo !== null && !isImageDataUrl(d.photo)) return bad(res, 'That image is not valid or is too large.');

  await query(
    `INSERT INTO employee_details
       (employee_id, hire_date, phone, birth_date, gender, civil_status, address,
        emergency_name, emergency_relation, emergency_phone, sss_no, philhealth_no, pagibig_no, tin, photo)
     VALUES ($1, NULLIF($2::text, '')::date, $3, NULLIF($4::text, '')::date, $5, $6, $7,
             $8, $9, $10, $11, $12, $13, $14, $15)
     ON CONFLICT (employee_id) DO UPDATE SET
       hire_date = EXCLUDED.hire_date, phone = EXCLUDED.phone, birth_date = EXCLUDED.birth_date,
       gender = EXCLUDED.gender, civil_status = EXCLUDED.civil_status, address = EXCLUDED.address,
       emergency_name = EXCLUDED.emergency_name, emergency_relation = EXCLUDED.emergency_relation,
       emergency_phone = EXCLUDED.emergency_phone, sss_no = EXCLUDED.sss_no,
       philhealth_no = EXCLUDED.philhealth_no, pagibig_no = EXCLUDED.pagibig_no,
       tin = EXCLUDED.tin, photo = EXCLUDED.photo`,
    [req.params.id, d.hireDate, d.phone, d.birthDate, d.gender, d.civilStatus, d.address,
     d.emergencyName, d.emergencyRelation, d.emergencyPhone, d.sssNo, d.philhealthNo, d.pagibigNo, d.tin, d.photo]
  );
  res.json(await getDetails(Number(req.params.id)));
});

export default router;
