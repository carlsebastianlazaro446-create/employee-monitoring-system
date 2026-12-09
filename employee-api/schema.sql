CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         VARCHAR(150) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name          VARCHAR(100) NOT NULL,
  role          VARCHAR(20)  NOT NULL CHECK (role IN ('Administrator', 'HR')),
  phone         VARCHAR(30)  NOT NULL DEFAULT '',
  avatar        TEXT,
  created_at    DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64) PRIMARY KEY,   -- SHA-256 of the cookie value; the cookie itself is never stored
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);

CREATE TABLE IF NOT EXISTS employees (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(100) NOT NULL,
  email      VARCHAR(150) NOT NULL,
  department VARCHAR(80)  NOT NULL,
  position   VARCHAR(80)  NOT NULL,
  status     VARCHAR(20)  NOT NULL DEFAULT 'Active'
             CHECK (status IN ('Active', 'On Leave', 'Inactive'))
);
CREATE UNIQUE INDEX IF NOT EXISTS employees_email_lower ON employees (lower(email));

CREATE TABLE IF NOT EXISTS employee_details (
  employee_id        INT PRIMARY KEY REFERENCES employees(id) ON DELETE CASCADE,
  hire_date          DATE,
  phone              VARCHAR(30)  NOT NULL DEFAULT '',
  birth_date         DATE,
  gender             VARCHAR(10)  NOT NULL DEFAULT '' CHECK (gender IN ('', 'Male', 'Female', 'Other')),
  civil_status       VARCHAR(10)  NOT NULL DEFAULT '' CHECK (civil_status IN ('', 'Single', 'Married', 'Widowed', 'Separated')),
  address            VARCHAR(300) NOT NULL DEFAULT '',
  emergency_name     VARCHAR(100) NOT NULL DEFAULT '',
  emergency_relation VARCHAR(50)  NOT NULL DEFAULT '',
  emergency_phone    VARCHAR(30)  NOT NULL DEFAULT '',
  sss_no             VARCHAR(20)  NOT NULL DEFAULT '',
  philhealth_no      VARCHAR(20)  NOT NULL DEFAULT '',
  pagibig_no         VARCHAR(20)  NOT NULL DEFAULT '',
  tin                VARCHAR(20)  NOT NULL DEFAULT '',
  photo              TEXT
);

CREATE TABLE IF NOT EXISTS attendance (
  id          SERIAL PRIMARY KEY,
  employee_id INT  NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  date        DATE NOT NULL,
  time_in     TIME,
  time_out    TIME,
  UNIQUE (employee_id, date)
);

CREATE TABLE IF NOT EXISTS leave_requests (
  id           SERIAL PRIMARY KEY,
  employee_id  INT  NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  type         VARCHAR(20) NOT NULL CHECK (type IN ('Vacation', 'Sick', 'Emergency', 'Other')),
  start_date   DATE NOT NULL,
  end_date     DATE NOT NULL,
  reason       TEXT NOT NULL,
  status       VARCHAR(20) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Rejected')),
  requested_on DATE NOT NULL DEFAULT CURRENT_DATE,
  CHECK (end_date >= start_date)
);

CREATE TABLE IF NOT EXISTS incident_reports (
  id           SERIAL PRIMARY KEY,
  employee_id  INT  NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  type         VARCHAR(20) NOT NULL CHECK (type IN ('Safety', 'Misconduct', 'Equipment', 'Harassment', 'Other')),
  severity     VARCHAR(10) NOT NULL CHECK (severity IN ('Low', 'Medium', 'High')),
  date         DATE NOT NULL,
  location     VARCHAR(150) NOT NULL,
  description  TEXT NOT NULL,
  reported_by  VARCHAR(100) NOT NULL,
  status       VARCHAR(20) NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Investigating', 'Resolved')),
  action_taken TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS documents (
  id          SERIAL PRIMARY KEY,
  employee_id INT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  category    VARCHAR(20) NOT NULL
              CHECK (category IN ('Contract', 'Government ID', 'Resume', 'Certificate', 'Medical', 'Clearance', 'Other')),
  file_name   VARCHAR(255) NOT NULL,          -- the name the user sees
  stored_name VARCHAR(100) NOT NULL UNIQUE,   -- random name on disk
  mime_type   VARCHAR(100) NOT NULL,
  size_bytes  INT NOT NULL,
  uploaded_on DATE NOT NULL DEFAULT CURRENT_DATE
);

CREATE TABLE IF NOT EXISTS employee_salaries (
  employee_id    INT PRIMARY KEY REFERENCES employees(id) ON DELETE CASCADE,
  monthly_salary NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (monthly_salary >= 0)
);

-- A paid pay period keeps a snapshot of the salaries used, so later salary edits don't change history
CREATE TABLE IF NOT EXISTS payroll_runs (
  period_key VARCHAR(10) PRIMARY KEY,         -- e.g. '2026-10-2'
  paid_on    TIMESTAMPTZ NOT NULL DEFAULT now(),
  paid_by    INT REFERENCES users(id) ON DELETE SET NULL,
  salaries   JSONB NOT NULL
);
