import cookieParser from 'cookie-parser';
import express from 'express';
import { loadUser, requireRole } from './auth.js';
import attendance from './routes/attendance.js';
import auth from './routes/auth.js';
import documents from './routes/documents.js';
import employees from './routes/employees.js';
import incidents from './routes/incidents.js';
import leaves from './routes/leaves.js';
import payroll from './routes/payroll.js';

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff'); // browsers must respect the declared file type
  next();
});
app.use(express.json({ limit: '1mb' })); // profile photos are small data URLs
app.use(cookieParser());
app.use('/api', loadUser);

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', auth);

// Who may use what, enforced here on the server
const staff = requireRole('Administrator', 'HR');
app.use('/api/employees', staff, employees);
app.use('/api/attendance', staff, attendance);
app.use('/api/leaves', staff, leaves);
app.use('/api/incidents', staff, incidents);
app.use('/api/documents', staff, documents);
app.use('/api/payroll', requireRole('Administrator'), payroll);

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// Turns errors into friendly responses instead of crashes
app.use((err, req, res, next) => {
  const known = {
    '23505': [409, 'That already exists (for example, a duplicate email).'],
    '23503': [400, 'The referenced employee does not exist.'],
    '23514': [400, 'A value is not allowed (check the status or type, or that the end date is not before the start date).'],
    '22001': [400, 'A value is too long.'],
    '22007': [400, 'Invalid date.'],
    '22008': [400, 'Invalid date.'],
    '22P02': [400, 'Invalid value.'],
  };
  if (known[err.code]) return res.status(known[err.code][0]).json({ error: known[err.code][1] });
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'The file is larger than 10 MB.' });
  if (err.name === 'MulterError') return res.status(400).json({ error: err.message });
  if (err.status && err.status < 500) return res.status(err.status).json({ error: err.message });

  console.error(err);
  res.status(500).json({ error: 'Server error.' });
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`API running at http://localhost:${port}`));
