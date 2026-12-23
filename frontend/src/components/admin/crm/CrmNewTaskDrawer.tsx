"use client";

import CrmDrawer from "@/components/admin/crm/fm0/CrmDrawer";
import CrmField from "@/components/admin/crm/fm0/CrmField";
import CrmInput from "@/components/admin/crm/fm0/CrmInput";
import CrmSelect from "@/components/admin/crm/fm0/CrmSelect";
import { createCrmTask } from "@/lib/adminCrmApi";
import { useEffect, useState } from "react";

const TASK_TYPES = ["To-do", "Follow-up", "Document", "Partner", "Payment"] as const;

export default function CrmNewTaskDrawer({
  open,
  onClose,
  onCreated,
  defaultTravellerId = "",
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: () => void;
  defaultTravellerId?: string;
}) {
  const [taskType, setTaskType] = useState<(typeof TASK_TYPES)[number]>("To-do");
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [priority, setPriority] = useState("normal");
  const [travellerId, setTravellerId] = useState(defaultTravellerId);
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setTravellerId(defaultTravellerId);
  }, [open, defaultTravellerId]);

  function reset() {
    setTaskType("To-do");
    setTitle("");
    setDueDate("");
    setDueTime("");
    setPriority("normal");
    setTravellerId(defaultTravellerId);
    setDescription("");
    setError("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Title is required.");
      return;
    }
    let dueAt: string | undefined;
    if (dueDate) {
      const time = dueTime || "10:00";
      dueAt = new Date(`${dueDate}T${time}:00`).toISOString();
    }
    setSaving(true);
    try {
      await createCrmTask({
        taskType,
        title: trimmed,
        dueAt,
        priority,
        travellerId: travellerId.trim() || undefined,
        description: description.trim(),
        reminder: "none",
      });
      reset();
      onCreated?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create task.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <CrmDrawer
      open={open}
      title="New task"
      description="Follow-up or to-do — surfaces on Tasks and My Day when due."
      onClose={() => {
        reset();
        onClose();
      }}
      widthClass="max-w-md"
    >
      <form className="flex flex-col gap-4" onSubmit={(e) => void submit(e)}>
        <label className="block text-sm">
          <span className="font-medium text-[var(--crm-ink)]">Type</span>
          <CrmSelect value={taskType} onChange={(e) => setTaskType(e.target.value as typeof taskType)}>
            {TASK_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </CrmSelect>
        </label>

        <CrmField label="Title" name="title" required value={title}>
          {(field) => (
            <CrmInput
              {...field}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs doing?"
            />
          )}
        </CrmField>

        <label className="block text-sm">
          <span className="font-medium text-[var(--crm-ink)]">Due</span>
          <div className="mt-1 grid grid-cols-2 gap-2">
            <CrmInput type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            <CrmInput type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} />
          </div>
        </label>

        <label className="block text-sm">
          <span className="font-medium text-[var(--crm-ink)]">Priority</span>
          <CrmSelect value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="normal">Normal</option>
            <option value="high">High</option>
          </CrmSelect>
        </label>

        {!defaultTravellerId ? (
          <label className="block text-sm">
            <span className="font-medium text-[var(--crm-ink)]">Traveller ID (optional)</span>
            <CrmInput
              value={travellerId}
              onChange={(e) => setTravellerId(e.target.value)}
              placeholder="From profile URL"
            />
          </label>
        ) : null}

        <label className="block text-sm">
          <span className="font-medium text-[var(--crm-ink)]">Notes</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            className="mt-1 w-full rounded-lg border border-[var(--crm-line-strong)] px-3 py-2 text-sm"
          />
        </label>

        {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="crm-btn-quiet text-sm" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="crm-btn-primary text-sm" disabled={saving}>
            {saving ? "Saving…" : "Create task"}
          </button>
        </div>
      </form>
    </CrmDrawer>
  );
}