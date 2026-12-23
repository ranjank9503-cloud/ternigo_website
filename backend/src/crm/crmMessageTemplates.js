import { getPool } from "../db.js";

const DEFAULT_TEMPLATES = [
  {
    code: "A1_INTAKE_ACK",
    channel: "whatsapp",
    name: "Intake acknowledgement",
    body: "Hi {{name}}, thanks for reaching out to Ternigo about {{destination}}. A travel expert will connect with you shortly.",
    whatsappApproved: false,
    fallbackChannel: "email",
  },
  {
    code: "A4_AFTER_HOURS",
    channel: "whatsapp",
    name: "After-hours holding",
    body: "Hi {{name}}, we received your enquiry for {{destination}}. Our team is offline until {{shiftStart}} IST — we will call you first thing in the morning.",
    whatsappApproved: false,
    fallbackChannel: "email",
  },
  {
    code: "A2_OWNER_ALERT",
    channel: "system",
    name: "Owner assignment alert",
    body: "New lead: {{name}} · {{destination}} · assigned to {{ownerId}}.",
    whatsappApproved: true,
    fallbackChannel: "system",
  },
  {
    code: "C6_QUOTE_NUDGE",
    channel: "whatsapp",
    name: "Quote link reminder",
    body: "Hi {{name}}, your Ternigo quote for {{destination}} ({{quoteNumber}}) is ready: {{quoteLink}}",
    whatsappApproved: false,
    fallbackChannel: "email",
  },
];

export async function ensureMessageTemplates() {
  const pool = getPool();
  if (!pool) return;
  for (const t of DEFAULT_TEMPLATES) {
    await pool.query(
      `INSERT INTO crm_message_templates (
        code, channel, name, body, whatsapp_approved, fallback_channel
      ) VALUES ($1,$2,$3,$4,$5,$6)
      ON CONFLICT (code) DO UPDATE SET
        name = EXCLUDED.name,
        body = EXCLUDED.body,
        updated_at = NOW()`,
      [t.code, t.channel, t.name, t.body, t.whatsappApproved, t.fallbackChannel],
    );
  }
}

function mapRow(row) {
  if (!row) return null;
  return {
    code: row.code,
    channel: row.channel,
    name: row.name,
    body: row.body,
    whatsappApproved: Boolean(row.whatsapp_approved),
    fallbackChannel: row.fallback_channel ?? "email",
    updatedAt: row.updated_at ? new Date(row.updated_at).toISOString() : null,
  };
}

export async function listMessageTemplates() {
  const pool = getPool();
  if (!pool) return [];
  await ensureMessageTemplates();
  const result = await pool.query(
    `SELECT * FROM crm_message_templates ORDER BY code ASC`,
  );
  return result.rows.map(mapRow);
}

export async function getMessageTemplate(code) {
  const pool = getPool();
  if (!pool) return null;
  await ensureMessageTemplates();
  const result = await pool.query(`SELECT * FROM crm_message_templates WHERE code = $1`, [code]);
  return mapRow(result.rows[0]);
}

export async function patchMessageTemplate(code, patch) {
  const pool = getPool();
  if (!pool) return { error: "Database not configured.", status: 503 };
  const existing = await getMessageTemplate(code);
  if (!existing) return { error: "Template not found.", status: 404 };

  const body = patch.body !== undefined ? String(patch.body) : existing.body;
  const whatsappApproved =
    patch.whatsappApproved !== undefined ? Boolean(patch.whatsappApproved) : existing.whatsappApproved;

  const result = await pool.query(
    `UPDATE crm_message_templates
     SET body = $2, whatsapp_approved = $3, updated_at = NOW()
     WHERE code = $1
     RETURNING *`,
    [code, body, whatsappApproved],
  );
  return { template: mapRow(result.rows[0]) };
}

export function renderMessageTemplate(body, variables = {}) {
  let out = String(body ?? "");
  for (const [key, value] of Object.entries(variables)) {
    out = out.replaceAll(`{{${key}}}`, String(value ?? ""));
  }
  return out;
}