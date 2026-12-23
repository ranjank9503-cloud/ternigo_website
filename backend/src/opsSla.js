import { getPool } from "./db.js";
import { listOpsTasks, markTaskEscalated, createOpsTask } from "./opsTasks.js";
import { getTripOperationById } from "./tripOperations.js";

const MS_HOUR = 60 * 60 * 1000;

async function notifyOpsManager(text) {
  const url = String(process.env.CRM_SLACK_WEBHOOK_URL ?? "").trim();
  if (!url) {
    console.warn("[ops-sla]", text);
    return;
  }
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: `[Ops] ${text}` }),
    });
  } catch (err) {
    console.error("ops Slack notify failed", err);
  }
}

export async function runOpsSlaTick() {
  const now = new Date();
  const taskEscalationHours = Number(process.env.OPS_TASK_ESCALATION_HOURS) || 24;
  const bookingConfirmHours = Number(process.env.OPS_BOOKING_CONFIRM_HOURS) || 48;

  let escalatedTasks = 0;
  let bookingAlerts = 0;
  let installmentTasks = 0;

  const openTasks = await listOpsTasks({ status: "open" });
  for (const task of openTasks) {
    if (!task.dueAt || task.escalatedAt) continue;
    const overdueMs = now.getTime() - new Date(task.dueAt).getTime();
    if (overdueMs >= taskEscalationHours * MS_HOUR) {
      await markTaskEscalated(task.id);
      const op = await getTripOperationById(task.tripOperationId);
      const label = op ? `TRIP-${String(op.opNumber).padStart(4, "0")}` : task.tripOperationId;
      await notifyOpsManager(
        `Task overdue (${task.title}) on ${label} — no action in ${taskEscalationHours}h.`,
      );
      escalatedTasks += 1;
    }
  }

  const pool = getPool();
  if (pool) {
    const bookingRows = await pool.query(
      `SELECT id, op_number, ops_pipeline_changed_at, created_at, booking_confirmed_at
       FROM trip_operations
       WHERE ops_pipeline_status = 'BOOKING_REQUESTED'
         AND booking_confirmed_at IS NULL`,
    );
    for (const row of bookingRows.rows) {
      const changed = row.ops_pipeline_changed_at ?? row.created_at;
      if (!changed) continue;
      const age = now.getTime() - new Date(changed).getTime();
      if (age >= bookingConfirmHours * MS_HOUR) {
        await notifyOpsManager(
          `BOOKING_REQUESTED not confirmed within ${bookingConfirmHours}h — TRIP-${String(row.op_number).padStart(4, "0")}.`,
        );
        bookingAlerts += 1;
      }
    }

    const dueInstallments = await pool.query(
      `SELECT i.id, i.trip_operation_id, i.due_date, i.amount_paise
       FROM ops_installments i
       WHERE i.status = 'pending' AND i.due_date <= CURRENT_DATE`,
    );
    for (const row of dueInstallments.rows) {
      const existing = openTasks.find(
        (t) =>
          t.tripOperationId === row.trip_operation_id &&
          t.taskType === "collect_installment" &&
          t.metadata?.installmentId === row.id,
      );
      if (!existing) {
        await createOpsTask({
          tripOperationId: row.trip_operation_id,
          taskType: "collect_installment",
          title: `Installment due (₹${row.amount_paise / 100})`,
          dueInHours: 24,
          metadata: { installmentId: row.id },
        });
        installmentTasks += 1;
      }
    }
  }

  return {
    ok: true,
    escalatedTasks,
    bookingAlerts,
    installmentTasksCreated: installmentTasks,
    at: now.toISOString(),
  };
}
