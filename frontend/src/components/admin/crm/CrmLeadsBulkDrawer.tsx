"use client";

import { bulkPatchTravellers, fetchCrmAgents } from "@/lib/adminCrmApi";
import { useEffect, useState } from "react";

type BulkAction = "assign" | "follow_up" | "status";

export default function CrmLeadsBulkDrawer({
  open,
  selectedIds,
  onClose,
  onDone,
}: {
  open: boolean;
  selectedIds: string[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [action, setAction] = useState<BulkAction>("assign");
  const [ownerId, setOwnerId] = useState("");
  const [followUpAt, setFollowUpAt] = useState("");
  const [stage, setStage] = useState("QUALIFIED");
  const [status, setStatus] = useState("Discovery");
  const [agents, setAgents] = useState<Awaited<ReturnType<typeof fetchCrmAgents>>>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    fetchCrmAgents().then(setAgents).catch(() => setAgents([]));
  }, [open]);

  if (!open) return null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const payload = {
        travellerIds: [...selectedIds],
        action,
        ownerId: action === "assign" ? ownerId : undefined,
        nextFollowUpAt: action === "follow_up" ? new Date(followUpAt).toISOString() : undefined,
        stage: action === "status" ? stage : undefined,
        status: action === "status" ? status : undefined,
      };
      const result = await bulkPatchTravellers(payload);
      if (result.failed > 0) {
        setError(`${result.failed} row(s) failed — check permissions or versions.`);
      } else {
        onDone();
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulk update failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/30" role="dialog" aria-modal>
      <button type="button" className="flex-1 cursor-default" aria-label="Close" onClick={onClose} />
      <form
        onSubmit={onSubmit}
        className="flex w-full max-w-md flex-col gap-4 border-l border-[var(--crm-line)] bg-white p-6 shadow-lg"
      >
        <h2 className="font-display m-0 text-lg font-bold">Bulk update · {selectedIds.length} leads</h2>

        <label className="text-sm font-semibold">
          Action
          <select
            className="crm-input mt-1 w-full"
            value={action}
            onChange={(e) => setAction(e.target.value as BulkAction)}
          >
            <option value="assign">Assign owner</option>
            <option value="follow_up">Set follow-up</option>
            <option value="status">Set stage & status</option>
          </select>
        </label>

        {action === "assign" ? (
          <label className="text-sm font-semibold">
            Travel expert
            <select
              className="crm-input mt-1 w-full"
              value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}
              required
            >
              <option value="">Choose…</option>
              {agents.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.displayName || a.id}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        {action === "follow_up" ? (
          <label className="text-sm font-semibold">
            Follow-up at
            <input
              type="datetime-local"
              className="crm-input mt-1 w-full"
              value={followUpAt}
              onChange={(e) => setFollowUpAt(e.target.value)}
              required
            />
          </label>
        ) : null}

        {action === "status" ? (
          <>
            <label className="text-sm font-semibold">
              Stage
              <input className="crm-input mt-1 w-full" value={stage} onChange={(e) => setStage(e.target.value)} />
            </label>
            <label className="text-sm font-semibold">
              Status
              <input className="crm-input mt-1 w-full" value={status} onChange={(e) => setStatus(e.target.value)} />
            </label>
            <p className="crm-muted m-0 text-xs">
              For pipeline moves with disposition logging, use the board or log outcome on each lead.
            </p>
          </>
        ) : null}

        {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

        <div className="mt-auto flex gap-2">
          <button type="button" className="crm-btn-quiet flex-1 text-sm" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="crm-btn-primary flex-1 text-sm" disabled={busy}>
            Apply
          </button>
        </div>
      </form>
    </div>
  );
}