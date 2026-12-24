"use client";

import CrmDispositionDrawer from "@/components/admin/crm/CrmDispositionDrawer";
import CrmFilterSelect from "@/components/admin/crm/CrmFilterSelect";
import {
  cancelCrmTask,
  completeCrmTask,
  fetchTravellerById,
  type CrmTaskRecord,
  type CrmTravellerRecord,
} from "@/lib/adminCrmApi";
import { travellerInitials } from "@/lib/crm/leadsListUtils";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type TaskGroups = {
  overdue: CrmTaskRecord[];
  today: CrmTaskRecord[];
  upcoming: CrmTaskRecord[];
};

function dayBounds() {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { start, end, now: new Date() };
}

function groupTasks(tasks: CrmTaskRecord[]): TaskGroups {
  const { start, end, now } = dayBounds();
  const overdue: CrmTaskRecord[] = [];
  const today: CrmTaskRecord[] = [];
  const upcoming: CrmTaskRecord[] = [];

  for (const task of tasks) {
    if (!task.dueAt) {
      upcoming.push(task);
      continue;
    }
    const due = new Date(task.dueAt);
    const active = task.status === "open" || task.status === "in_progress";
    if (active && due < now) {
      overdue.push(task);
    } else if (due >= start && due <= end) {
      today.push(task);
    } else if (due > end) {
      upcoming.push(task);
    } else {
      upcoming.push(task);
    }
  }

  const byDue = (a: CrmTaskRecord, b: CrmTaskRecord) =>
    new Date(a.dueAt ?? 0).getTime() - new Date(b.dueAt ?? 0).getTime();
  overdue.sort(byDue);
  today.sort(byDue);
  upcoming.sort(byDue);
  return { overdue, today, upcoming };
}

function taskKeyLabel(id: string) {
  return `TK-${id.replace(/-/g, "").slice(0, 4).toUpperCase()}`;
}

function formatDueChip(task: CrmTaskRecord, section: keyof TaskGroups) {
  if (!task.dueAt) return "No due date";
  const due = new Date(task.dueAt);
  const { now } = dayBounds();
  if (section === "overdue") {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    if (due.toDateString() === y.toDateString()) {
      return `Yesterday ${due.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;
    }
    return due.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  }
  if (section === "today") {
    return due.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  }
  return due.toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

function priorityLabel(priority?: string) {
  const p = String(priority ?? "normal").toLowerCase();
  if (p === "high") return "High";
  return "Normal";
}

function statusLabel(status: string) {
  if (status === "in_progress") return "◐ In progress";
  if (status === "done") return "✓ Done";
  if (status === "cancelled") return "⊘ Cancelled";
  return "○ Open";
}

function taskNeedsDisposition(task: CrmTaskRecord) {
  return task.taskType === "Follow-up" || task.title.startsWith("B7:");
}

function SectionHeader({
  tone,
  count,
  label,
}: {
  tone: "overdue" | "today" | "upcoming";
  count: number;
  label: string;
}) {
  const color =
    tone === "overdue"
      ? "text-[var(--crm-danger)]"
      : tone === "today"
        ? "text-[var(--crm-warning)]"
        : "text-[var(--crm-ink-muted)]";
  return (
    <div className={`crm-task-grp ${color}`}>
      {label} · {count}
    </div>
  );
}

function DueChip({ section, task }: { section: keyof TaskGroups; task: CrmTaskRecord }) {
  const cls =
    section === "overdue"
      ? "crm-chip--overdue"
      : section === "today"
        ? "crm-chip--today"
        : "crm-chip--upcoming";
  return (
    <span className={`crm-chip h-[26px] min-h-0 whitespace-nowrap ${cls}`}>
      {formatDueChip(task, section)}
    </span>
  );
}

export default function CrmTasksWorkspace({
  tasks,
  overdueOnly,
  scope,
  onScopeChange,
  canTeamScope,
  onRefresh,
}: {
  tasks: CrmTaskRecord[];
  overdueOnly: boolean;
  scope: "me" | "team";
  onScopeChange: (scope: "me" | "team") => void;
  canTeamScope: boolean;
  onRefresh: () => void;
}) {
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");

  const groups = useMemo(() => {
    let filtered = tasks;
    if (typeFilter) filtered = filtered.filter((t) => t.taskType === typeFilter);
    if (statusFilter) filtered = filtered.filter((t) => t.status === statusFilter);
    if (priorityFilter)
      filtered = filtered.filter(
        (t) => String(t.priority ?? "normal").toLowerCase() === priorityFilter,
      );
    if (overdueOnly) {
      filtered = filtered.filter((t) => {
        if (!t.dueAt) return false;
        return new Date(t.dueAt) < new Date();
      });
    }
    return groupTasks(filtered);
  }, [tasks, overdueOnly, typeFilter, statusFilter, priorityFilter]);

  const flatOrdered = useMemo(
    () => [...groups.overdue, ...groups.today, ...groups.upcoming],
    [groups],
  );

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = flatOrdered.find((t) => t.id === selectedId) ?? flatOrdered[0] ?? null;

  useEffect(() => {
    if (!flatOrdered.length) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !flatOrdered.some((t) => t.id === selectedId)) {
      setSelectedId(flatOrdered[0].id);
    }
  }, [flatOrdered, selectedId]);

  const [dispositionTask, setDispositionTask] = useState<CrmTaskRecord | null>(null);
  const [traveller, setTraveller] = useState<CrmTravellerRecord | null>(null);
  const [error, setError] = useState("");

  async function openDispositionFlow(task: CrmTaskRecord) {
    setError("");
    setDispositionTask(task);
    if (task.travellerId) {
      try {
        setTraveller(await fetchTravellerById(task.travellerId));
      } catch {
        setTraveller(null);
      }
    } else {
      setTraveller(null);
    }
  }

  async function markDone(task: CrmTaskRecord) {
    setError("");
    try {
      await completeCrmTask(task.id, {});
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not complete task.");
    }
  }

  async function cancelTask(task: CrmTaskRecord) {
    if (!window.confirm(`Cancel task “${task.title}”?`)) return;
    setError("");
    try {
      await cancelCrmTask(task.id);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not cancel task.");
    }
  }

  async function onRowCheckbox(task: CrmTaskRecord, e: React.MouseEvent) {
    e.stopPropagation();
    if (task.status === "done" || task.status === "cancelled") return;
    if (taskNeedsDisposition(task) && task.travellerId) {
      await openDispositionFlow(task);
      return;
    }
    await markDone(task);
  }

  function renderRow(task: CrmTaskRecord, section: keyof TaskGroups) {
    const isSelected = selected?.id === task.id;
    const high = String(task.priority ?? "").toLowerCase() === "high";
    const done = task.status === "done";
    const cancelled = task.status === "cancelled";
    return (
      <div
        key={task.id}
        role="button"
        tabIndex={0}
        onClick={() => setSelectedId(task.id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") setSelectedId(task.id);
        }}
        className={`crm-task-row ${isSelected ? "crm-task-row--selected" : ""} ${
          done || cancelled ? "crm-task-row--done" : ""
        }`}
      >
        <input
          type="checkbox"
          aria-label={`Done: ${task.title}`}
          checked={done}
          disabled={done || cancelled}
          onClick={(e) => void onRowCheckbox(task, e)}
          onChange={() => {}}
        />
        <div className="min-w-0 flex-1 basis-[220px]">
          <p className={`m-0 font-semibold ${done ? "line-through" : ""}`}>{task.title}</p>
          <p className="crm-muted m-0 mt-0.5 text-[13px]">
            {task.taskType}
            {task.channel ? ` · ${task.channel}` : ""}
            {task.travellerId ? (
              <>
                {" · "}
                <Link
                  href={`/admin/crm/leads/${task.travellerId}`}
                  className="font-semibold text-[var(--crm-accent)]"
                  onClick={(e) => e.stopPropagation()}
                >
                  {task.travellerName || "Traveller"}
                </Link>
              </>
            ) : null}
            {task.journeyNumber ? ` · ${task.journeyNumber}` : ""}
          </p>
        </div>
        <span className={`crm-tag ${high ? "crm-tag--danger" : "bg-[var(--crm-soft)] text-[var(--crm-ink)]"}`}>
          {priorityLabel(task.priority)}
        </span>
        <span
          className={`text-[13px] font-semibold ${
            task.status === "in_progress"
              ? "text-[var(--crm-ocean)]"
              : task.status === "done"
                ? "text-[var(--crm-success)]"
                : "text-[var(--crm-ink)]"
          }`}
        >
          {statusLabel(task.status)}
        </span>
        {!done && !cancelled ? <DueChip section={section} task={task} /> : null}
      </div>
    );
  }

  return (
    <>
      <CrmDispositionDrawer
        traveller={traveller}
        open={Boolean(dispositionTask && traveller)}
        onClose={() => {
          setDispositionTask(null);
          setTraveller(null);
        }}
        taskId={dispositionTask?.id}
        onSaved={() => {
          setDispositionTask(null);
          setTraveller(null);
          onRefresh();
        }}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="crm-segmented" role="group" aria-label="Whose tasks">
          <button type="button" aria-pressed={scope === "me"} onClick={() => onScopeChange("me")}>
            My tasks
          </button>
          {canTeamScope ? (
            <button type="button" aria-pressed={scope === "team"} onClick={() => onScopeChange("team")}>
              Team tasks
            </button>
          ) : null}
        </div>
        <CrmFilterSelect
          label="Type"
          value={typeFilter}
          options={[
            { value: "", label: "All" },
            ...[...new Set(tasks.map((t) => t.taskType))].map((v) => ({ value: v, label: v })),
          ]}
          onChange={setTypeFilter}
        />
        <CrmFilterSelect
          label="Status"
          value={statusFilter}
          options={[
            { value: "", label: "Open + in progress" },
            { value: "open", label: "Open" },
            { value: "in_progress", label: "In progress" },
            { value: "done", label: "Done" },
          ]}
          onChange={setStatusFilter}
        />
        <CrmFilterSelect
          label="Priority"
          value={priorityFilter}
          options={[
            { value: "", label: "All" },
            { value: "high", label: "High" },
            { value: "normal", label: "Normal" },
          ]}
          onChange={setPriorityFilter}
        />
        {overdueOnly ? (
          <Link href="/admin/crm/tasks" className="text-sm font-semibold text-[var(--crm-accent)]">
            Show all due
          </Link>
        ) : (
          <Link
            href="/admin/crm/tasks?overdue=1"
            className="text-sm font-semibold text-[var(--crm-accent)]"
          >
            Overdue only
          </Link>
        )}
      </div>

      {error ? <p className="mb-3 text-sm text-[var(--crm-danger)]">{error}</p> : null}

      <div className="flex flex-wrap items-start gap-5">
        <section
          className="crm-card min-w-0 flex-[3_1_520px] overflow-hidden"
          aria-label="Task list"
        >
          {flatOrdered.length === 0 ? (
            <p className="crm-muted px-5 py-10 text-center text-sm">No tasks in this view.</p>
          ) : (
            <>
              {groups.overdue.length > 0 ? (
                <>
                  <SectionHeader tone="overdue" count={groups.overdue.length} label="Overdue" />
                  {groups.overdue.map((t) => renderRow(t, "overdue"))}
                </>
              ) : null}
              {groups.today.length > 0 ? (
                <>
                  <SectionHeader tone="today" count={groups.today.length} label="Today" />
                  {groups.today.map((t) => renderRow(t, "today"))}
                </>
              ) : null}
              {groups.upcoming.length > 0 ? (
                <>
                  <SectionHeader tone="upcoming" count={groups.upcoming.length} label="Upcoming" />
                  {groups.upcoming.map((t) => renderRow(t, "upcoming"))}
                </>
              ) : null}
            </>
          )}
        </section>

        <aside
          className="crm-card flex min-w-0 flex-[2_1_340px] flex-col gap-4 p-6"
          aria-labelledby={selected ? "crm-task-detail-title" : undefined}
        >
          {!selected ? (
            <p className="crm-muted text-sm">Select a task to see details.</p>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <span className="crm-muted text-[13px] font-semibold">
                  TASK · {taskKeyLabel(selected.id)}
                </span>
                <h2
                  id="crm-task-detail-title"
                  className="font-display m-0 text-xl leading-7 font-bold text-[var(--crm-ink)]"
                >
                  {selected.title}
                </h2>
              </div>

              <ol
                aria-label="Task lifecycle"
                className="m-0 grid list-none grid-cols-3 gap-1.5 p-0 text-center text-[13px] font-semibold"
              >
                <li
                  className={`rounded-full px-2 py-2 ${
                    selected.status === "open" || selected.status === "in_progress" || selected.status === "done"
                      ? "bg-[var(--crm-soft)]"
                      : "border border-dashed border-[var(--crm-line-strong)] text-[var(--crm-ink-muted)]"
                  }`}
                >
                  ✓ Open
                </li>
                <li
                  aria-current={selected.status === "in_progress" ? "step" : undefined}
                  className={`rounded-full px-2 py-2 ${
                    selected.status === "in_progress"
                      ? "bg-[var(--crm-ocean)] text-white"
                      : selected.status === "done"
                        ? "bg-[var(--crm-soft)]"
                        : "border border-dashed border-[var(--crm-line-strong)] text-[var(--crm-ink-muted)]"
                  }`}
                >
                  In progress
                </li>
                <li
                  className={`rounded-full px-2 py-2 ${
                    selected.status === "done"
                      ? "bg-[var(--crm-success)] text-white"
                      : "border border-dashed border-[var(--crm-line-strong)] text-[var(--crm-ink-muted)]"
                  }`}
                >
                  Done
                </li>
              </ol>

              <dl className="crm-profile-kv">
                <dt className="text-[var(--crm-ink-muted)]">Type</dt>
                <dd className="m-0 font-medium">{selected.taskType}</dd>
                <dt className="text-[var(--crm-ink-muted)]">Due</dt>
                <dd className="m-0 font-medium">
                  {selected.dueAt ? (
                    <DueChip
                      section={
                        groups.overdue.includes(selected)
                          ? "overdue"
                          : groups.today.includes(selected)
                            ? "today"
                            : "upcoming"
                      }
                      task={selected}
                    />
                  ) : (
                    "—"
                  )}
                </dd>
                <dt className="text-[var(--crm-ink-muted)]">Reminder</dt>
                <dd className="m-0 font-medium capitalize">
                  {selected.reminder && selected.reminder !== "none" ? selected.reminder : "None"}
                </dd>
                <dt className="text-[var(--crm-ink-muted)]">Priority</dt>
                <dd className="m-0 font-medium">{priorityLabel(selected.priority)}</dd>
                <dt>Owner</dt>
                <dd className="flex items-center gap-2">
                  <span className="crm-board-avatar">{travellerInitials(selected.ownerId)}</span>
                  {selected.ownerId}
                </dd>
                <dt className="text-[var(--crm-ink-muted)]">Linked to</dt>
                <dd className="m-0 font-medium">
                  {selected.travellerId ? (
                    <Link
                      href={`/admin/crm/leads/${selected.travellerId}`}
                      className="font-semibold text-[var(--crm-accent)]"
                    >
                      {selected.travellerName || "Traveller profile"}
                    </Link>
                  ) : (
                    "—"
                  )}
                  {selected.journeyNumber ? (
                    <span className="crm-muted"> · {selected.journeyNumber}</span>
                  ) : null}
                </dd>
              </dl>

              {selected.description ? (
                <p className="crm-muted m-0 border-t border-[var(--crm-line)] pt-3 text-sm">
                  {selected.description}
                </p>
              ) : null}

              <div className="border-t border-[var(--crm-line)] pt-3.5 text-[13px]">
                <p className="m-0 text-sm font-bold">History</p>
                {selected.createdAt ? (
                  <p className="crm-muted m-0 mt-1">
                    {new Date(selected.createdAt).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}{" "}
                    · Created
                  </p>
                ) : (
                  <p className="crm-muted m-0 mt-1">No history yet.</p>
                )}
                {selected.completedAt ? (
                  <p className="crm-muted m-0 mt-1">
                    Completed{" "}
                    {new Date(selected.completedAt).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                ) : null}
              </div>

              <div className="mt-auto flex flex-wrap justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  className="crm-btn-quiet text-sm"
                  disabled={selected.status === "done" || selected.status === "cancelled"}
                  onClick={() => void cancelTask(selected)}
                >
                  Cancel task
                </button>
                {taskNeedsDisposition(selected) && selected.travellerId ? (
                  <button
                    type="button"
                    className="crm-btn-primary text-sm"
                    onClick={() => void openDispositionFlow(selected)}
                    disabled={selected.status === "done"}
                  >
                    Mark done
                  </button>
                ) : (
                  <button
                    type="button"
                    className="crm-btn-primary text-sm"
                    onClick={() => void markDone(selected)}
                    disabled={selected.status === "done"}
                  >
                    Mark done
                  </button>
                )}
              </div>
              <p className="crm-muted m-0 text-[13px]">
                Completing a follow-up opens the disposition sheet so the next step is always set.
              </p>
            </>
          )}
        </aside>
      </div>
    </>
  );
}