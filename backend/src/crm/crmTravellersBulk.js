import { writeCrmAudit } from "./crmAudit.js";
import { patchTraveller } from "./travellers.js";

export async function bulkPatchTravellers(travellerIds, patch, actorId = "") {
  const ids = [...new Set((travellerIds ?? []).map((x) => String(x).trim()).filter(Boolean))];
  if (!ids.length) return { error: "travellerIds required.", status: 400 };
  if (ids.length > 50) return { error: "Max 50 travellers per bulk action.", status: 400 };

  const action = String(patch.action ?? "patch").toLowerCase();
  const results = [];

  for (const id of ids) {
    let body = {};
    if (action === "assign") {
      const ownerId = String(patch.ownerId ?? "").trim();
      if (!ownerId) return { error: "ownerId required for assign.", status: 400 };
      body = { ownerId, assignmentReason: String(patch.reason ?? "Bulk assign").slice(0, 200) };
    } else if (action === "follow_up") {
      const at = patch.nextFollowUpAt;
      if (!at) return { error: "nextFollowUpAt required.", status: 400 };
      body = { nextFollowUpAt: at };
    } else if (action === "status") {
      const stage = String(patch.stage ?? "").trim();
      const status = String(patch.status ?? "").trim();
      if (!stage || !status) return { error: "stage and status required.", status: 400 };
      body = { stage, status };
    } else {
      return { error: "action must be assign, follow_up, or status.", status: 400 };
    }

    const updated = await patchTraveller(id, body, actorId);
    if (updated.error) {
      results.push({ id, ok: false, error: updated.error });
    } else {
      results.push({ id, ok: true });
      await writeCrmAudit({
        actorId,
        action: `bulk_${action}`,
        entityType: "traveller",
        entityId: id,
        after: body,
      });
    }
  }

  const ok = results.filter((r) => r.ok).length;
  return { ok, failed: results.length - ok, results };
}