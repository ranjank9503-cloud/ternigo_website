import { getPool } from "../db.js";

export async function listCrmTeams() {
  const pool = getPool();
  if (!pool) return [];
  const result = await pool.query(`SELECT id, name FROM crm_teams ORDER BY name ASC`);
  return result.rows.map((row) => ({
    id: String(row.id),
    name: String(row.name ?? ""),
  }));
}