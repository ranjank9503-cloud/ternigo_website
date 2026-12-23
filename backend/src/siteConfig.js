import { getPool } from "./db.js";

export async function getSiteConfig(key) {
  const pool = getPool();
  if (!pool) return null;

  const result = await pool.query(`SELECT value FROM site_config WHERE key = $1`, [key]);
  const value = result.rows[0]?.value;
  return value ?? null;
}

export async function setSiteConfig(key, value) {
  const pool = getPool();
  if (!pool) return false;

  await pool.query(
    `INSERT INTO site_config (key, value, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
    [key, JSON.stringify(value)],
  );
  return true;
}
