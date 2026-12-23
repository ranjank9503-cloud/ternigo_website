"use client";

export type AutomationStepKind = "reminder" | "send_template" | "create_task" | "wait";

export type AutomationGraphStep = {
  kind: AutomationStepKind;
  offsetDays?: number;
  taskTitle?: string;
  templateCode?: string;
  waitHours?: number;
  label?: string;
};

/** @deprecated use AutomationGraphStep */
export type AutomationReminderStep = AutomationGraphStep;

const KIND_LABEL: Record<AutomationStepKind, string> = {
  reminder: "T− reminder",
  send_template: "Send template",
  create_task: "Create task",
  wait: "Wait",
};

type Props = {
  steps: AutomationGraphStep[];
  onChange: (steps: AutomationGraphStep[]) => void;
};

export default function CrmAutomationStepBuilder({ steps, onChange }: Props) {
  function updateRow(index: number, patch: Partial<AutomationGraphStep>) {
    onChange(steps.map((s, i) => (i === index ? { ...s, ...patch } : s)));
  }

  function addRow(kind: AutomationStepKind = "reminder") {
    const base: AutomationGraphStep = { kind };
    if (kind === "reminder") Object.assign(base, { offsetDays: -7, taskTitle: "Reminder" });
    if (kind === "send_template") Object.assign(base, { templateCode: "TPL_CODE", offsetDays: 0 });
    if (kind === "create_task") Object.assign(base, { taskTitle: "Follow up", offsetDays: 0 });
    if (kind === "wait") Object.assign(base, { waitHours: 24, label: "Cool-down" });
    onChange([...steps, base]);
  }

  function removeRow(index: number) {
    onChange(steps.filter((_, i) => i !== index));
  }

  function moveRow(index: number, dir: -1 | 1) {
    const j = index + dir;
    if (j < 0 || j >= steps.length) return;
    const next = [...steps];
    [next[index], next[j]] = [next[j], next[index]];
    onChange(next);
  }

  return (
    <section className="space-y-3" aria-label="Automation steps">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 text-sm font-bold">Visual step builder (AU2)</h3>
        <div className="flex flex-wrap gap-1">
          {(["reminder", "send_template", "create_task", "wait"] as const).map((k) => (
            <button key={k} type="button" className="crm-btn-quiet text-xs" onClick={() => addRow(k)}>
              + {KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </div>
      {steps.length === 0 ? (
        <p className="crm-muted m-0 text-sm">No steps — add a node or edit JSON below.</p>
      ) : (
        <ol className="relative m-0 list-none space-y-0 p-0 pl-2">
          {steps.map((step, index) => (
            <li key={index} className="relative pb-4 pl-6 last:pb-0">
              {index < steps.length - 1 ? (
                <span
                  className="absolute top-8 bottom-0 left-[11px] w-0.5 bg-[var(--crm-line-strong)]"
                  aria-hidden
                />
              ) : null}
              <span
                className="absolute top-3 left-0 flex h-6 w-6 items-center justify-center rounded-full border border-[var(--crm-line-strong)] bg-white text-[10px] font-bold"
                aria-hidden
              >
                {index + 1}
              </span>
              <div className="rounded-xl border border-[var(--crm-line)] p-3">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <select
                    className="crm-input text-xs font-semibold"
                    value={step.kind ?? "reminder"}
                    onChange={(e) =>
                      updateRow(index, { kind: e.target.value as AutomationStepKind })
                    }
                  >
                    {Object.entries(KIND_LABEL).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="crm-btn-quiet text-xs"
                    disabled={index === 0}
                    onClick={() => moveRow(index, -1)}
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    className="crm-btn-quiet text-xs"
                    disabled={index === steps.length - 1}
                    onClick={() => moveRow(index, 1)}
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    className="crm-btn-quiet ml-auto text-xs text-[var(--crm-danger)]"
                    onClick={() => removeRow(index)}
                  >
                    Remove
                  </button>
                </div>
                <StepFields step={step} onPatch={(p) => updateRow(index, p)} />
              </div>
            </li>
          ))}
        </ol>
      )}
      <p className="crm-muted m-0 text-xs">
        Saved into <code>config.graph</code> and mirrored <code>config.reminders</code> for reminder rows.
      </p>
    </section>
  );
}

function StepFields({
  step,
  onPatch,
}: {
  step: AutomationGraphStep;
  onPatch: (p: Partial<AutomationGraphStep>) => void;
}) {
  const kind = step.kind ?? "reminder";
  return (
    <div className="flex flex-wrap items-end gap-2">
      {(kind === "reminder" || kind === "send_template" || kind === "create_task") && (
        <label className="text-xs font-semibold">
          T− days
          <input
            type="number"
            className="crm-input mt-1 w-24 text-sm"
            value={step.offsetDays ?? 0}
            onChange={(e) => onPatch({ offsetDays: Number(e.target.value) })}
          />
        </label>
      )}
      {(kind === "reminder" || kind === "create_task") && (
        <label className="min-w-[200px] flex-1 text-xs font-semibold">
          Task title
          <input
            type="text"
            className="crm-input mt-1 w-full text-sm"
            value={step.taskTitle ?? ""}
            onChange={(e) => onPatch({ taskTitle: e.target.value })}
          />
        </label>
      )}
      {(kind === "reminder" || kind === "send_template") && (
        <label className="min-w-[140px] text-xs font-semibold">
          Template code
          <input
            type="text"
            className="crm-input mt-1 w-full text-sm"
            value={step.templateCode ?? ""}
            onChange={(e) => onPatch({ templateCode: e.target.value })}
            placeholder={kind === "send_template" ? "required" : "optional"}
          />
        </label>
      )}
      {kind === "wait" && (
        <>
          <label className="text-xs font-semibold">
            Wait (hours)
            <input
              type="number"
              className="crm-input mt-1 w-28 text-sm"
              value={step.waitHours ?? 0}
              onChange={(e) => onPatch({ waitHours: Number(e.target.value) })}
            />
          </label>
          <label className="min-w-[160px] flex-1 text-xs font-semibold">
            Label
            <input
              type="text"
              className="crm-input mt-1 w-full text-sm"
              value={step.label ?? ""}
              onChange={(e) => onPatch({ label: e.target.value })}
            />
          </label>
        </>
      )}
    </div>
  );
}

function normalizeGraphStep(raw: unknown): AutomationGraphStep {
  const row: Partial<AutomationGraphStep> =
    raw && typeof raw === "object" ? (raw as AutomationGraphStep) : {};
  const kind = row.kind ?? "reminder";
  return {
    kind,
    offsetDays: Number(row.offsetDays ?? 0),
    taskTitle: row.taskTitle ? String(row.taskTitle) : undefined,
    templateCode: row.templateCode ? String(row.templateCode) : undefined,
    waitHours: row.waitHours != null ? Number(row.waitHours) : undefined,
    label: row.label ? String(row.label) : undefined,
  };
}

export function graphFromConfig(config: Record<string, unknown>): AutomationGraphStep[] {
  const graph = config.graph;
  if (Array.isArray(graph) && graph.length > 0) {
    return graph.map(normalizeGraphStep);
  }
  return remindersFromConfig(config);
}

export function remindersFromConfig(config: Record<string, unknown>): AutomationGraphStep[] {
  const raw = config.reminders;
  if (!Array.isArray(raw)) return [];
  return raw.map((r) => ({ ...normalizeGraphStep(r), kind: "reminder" }));
}

function remindersFromGraph(steps: AutomationGraphStep[]): AutomationGraphStep[] {
  return steps
    .filter((s) => (s.kind ?? "reminder") === "reminder")
    .map((s) => ({
      offsetDays: s.offsetDays,
      taskTitle: s.taskTitle,
      templateCode: s.templateCode,
      kind: "reminder" as const,
    }));
}

export function mergeGraphIntoConfig(
  config: Record<string, unknown>,
  steps: AutomationGraphStep[],
): Record<string, unknown> {
  return { ...config, graph: steps, reminders: remindersFromGraph(steps) };
}

/** @deprecated use mergeGraphIntoConfig */
export function mergeRemindersIntoConfig(
  config: Record<string, unknown>,
  steps: AutomationGraphStep[],
): Record<string, unknown> {
  return mergeGraphIntoConfig(config, steps);
}