INSERT INTO employees (name, email, department, position, status) VALUES
  ('Maria Santos', 'maria@company.com', 'HR',      'HR Manager',   'Active'),
  ('John Reyes',   'john@company.com',  'IT',      'Developer',    'Active'),
  ('Ana Cruz',     'ana@company.com',   'Finance', 'Accountant',   'On Leave'),
  ('Mark Lim',     'mark@company.com',  'IT',      'System Admin', 'Active'),
  ('Sofia Garcia', 'sofia@company.com', 'Sales',   'Sales Lead',   'Inactive');

INSERT INTO employee_salaries (employee_id, monthly_salary)
SELECT e.id, v.salary
FROM employees e
JOIN (VALUES
  ('maria@company.com', 45000), ('john@company.com', 38000), ('ana@company.com', 32000),
  ('mark@company.com', 35000),  ('sofia@company.com', 28000)
) AS v(email, salary) ON v.email = e.email;

WITH days AS (SELECT (current_date - n) AS d FROM generate_series(1, 30) AS n)
INSERT INTO attendance (employee_id, date, time_in, time_out)
SELECT e.id, days.d,
       TIME '08:45' + (((e.id * 13 + EXTRACT(DAY FROM days.d)::int * 7) % 40) * INTERVAL '1 minute'),
       TIME '17:00' + (((e.id * 11 + EXTRACT(DAY FROM days.d)::int * 5) % 60) * INTERVAL '1 minute')
FROM employees e
CROSS JOIN days
WHERE e.status = 'Active'
  AND EXTRACT(ISODOW FROM days.d) < 6
  AND (e.id * 7 + EXTRACT(DAY FROM days.d)::int * 3) % 11 <> 0
ON CONFLICT (employee_id, date) DO NOTHING;

INSERT INTO leave_requests (employee_id, type, start_date, end_date, reason, status, requested_on)
SELECT e.id, v.type, current_date + v.s, current_date + v.f, v.reason, v.status, current_date + v.r
FROM (VALUES
  ('john@company.com',  'Vacation', 5,  9,  'Family trip',     'Pending',  -2),
  ('mark@company.com',  'Sick',     1,  2,  'Flu and fever',   'Pending',  -1),
  ('ana@company.com',   'Vacation', -3, 4,  'Out of town',     'Approved', -14),
  ('maria@company.com', 'Other',    10, 10, 'Personal errand', 'Rejected', -5)
) AS v(email, type, s, f, reason, status, r)
JOIN employees e ON e.email = v.email;

INSERT INTO incident_reports (employee_id, type, severity, date, location, description, reported_by, status, action_taken)
SELECT e.id, v.type, v.severity, current_date + v.d, v.location, v.description, v.reported_by, v.status, v.action
FROM (VALUES
  ('john@company.com',  'Equipment',  'Low',    -2, 'IT Room',     'Laptop charger overheated and was replaced.',        'Mark Lim',     'Resolved',      'Charger replaced, old unit disposed.'),
  ('mark@company.com',  'Safety',     'High',   -1, 'Server Room', 'Water leak near the server rack.',                   'Maria Santos', 'Investigating', ''),
  ('sofia@company.com', 'Misconduct', 'Medium', -6, 'Sales Floor', 'Repeated disregard of dress code after a warning.',  'Maria Santos', 'Open',          '')
) AS v(email, type, severity, d, location, description, reported_by, status, action)
JOIN employees e ON e.email = v.email;

src/
