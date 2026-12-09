import pg from 'pg';

// DATE comes back as 'YYYY-MM-DD' text (no timezone shifts); NUMERIC as a JS number
pg.types.setTypeParser(1082, (v) => v);
pg.types.setTypeParser(1700, (v) => Number(v));

export const TZ = process.env.APP_TIMEZONE || 'Asia/Manila';

export const pool = new pg.Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
});

export const query = (text, params) => pool.query(text, params);
