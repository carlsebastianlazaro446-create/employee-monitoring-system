import { Router } from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { query } from '../db.js';
import { UPLOAD_DIR, removeFiles } from '../uploads.js';
import { bad } from '../util.js';

const router = Router();

const CATEGORIES = ['Contract', 'Government ID', 'Resume', 'Certificate', 'Medical', 'Clearance', 'Other'];

// Only these types are accepted, and the type is decided by the extension we allow, not by the client
const TYPES = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    // A random name on disk, so uploads can't overwrite each other or escape the folder
    filename: (req, file, cb) => cb(null, randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    if (TYPES[path.extname(file.originalname).toLowerCase()]) return cb(null, true);
    cb(Object.assign(new Error('Only PDF, PNG, JPG and Word files are allowed.'), { status: 400 }));
  },
});

router.get('/', async (req, res) => {
  const { rows } = await query(
    `SELECT id, employee_id AS "employeeId", category, file_name AS "fileName",
            size_bytes AS "size", uploaded_on AS "uploadedOn"
     FROM documents ORDER BY id DESC`
  );
  res.json(rows);
});

// multipart form: employeeId, category, file
router.post('/', upload.single('file'), async (req, res) => {
  const file = req.file;
  if (!file) return bad(res, 'Please choose a file.');

  const { employeeId, category } = req.body ?? {};
  try {
    if (!employeeId || !CATEGORIES.includes(category)) {
      await unlink(file.path).catch(() => {});
      return bad(res, 'Please choose an employee and a category.');
    }
    // multer reads file names as latin1; convert back so names like "RÃ©sumÃ©.pdf" stay intact
    const original = Buffer.from(file.originalname, 'latin1').toString('utf8').slice(0, 255);
    const { rows } = await query(
      `INSERT INTO documents (employee_id, category, file_name, stored_name, mime_type, size_bytes)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, employee_id AS "employeeId", category, file_name AS "fileName",
                 size_bytes AS "size", uploaded_on AS "uploadedOn"`,
      [employeeId, category, original, file.filename, TYPES[path.extname(file.filename)], file.size]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    await unlink(file.path).catch(() => {}); // don't leave an orphan file behind
    throw err;
  }
});

// Only signed-in staff can fetch files (this route sits behind the login check)
router.get('/:id/file', async (req, res) => {
  const { rows } = await query('SELECT file_name, stored_name, mime_type FROM documents WHERE id = $1', [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Document not found.' });

  const { file_name, stored_name, mime_type } = rows[0];
  res.type(mime_type);
  res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(file_name)}`);
  res.sendFile(path.join(UPLOAD_DIR, stored_name), (err) => {
    if (err && !res.headersSent) res.status(404).json({ error: 'The file is missing on the server.' });
  });
});

router.delete('/:id', async (req, res) => {
  const { rows } = await query('DELETE FROM documents WHERE id = $1 RETURNING stored_name', [req.params.id]);
  if (!rows.length) return res.status(404).json({ error: 'Document not found.' });
  await removeFiles([rows[0].stored_name]);
  res.json({ ok: true });
});

export default router;
