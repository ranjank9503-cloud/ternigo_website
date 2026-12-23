"use client";

import {
  fetchCrmAgentSettings,
  patchCrmAgentSettings,
  patchCrmAutoAssignSettings,
  type CrmAgentSettingsRecord,
  type CrmAssignmentPool,
  type CrmAutoAssignConfig,
} from "@/lib/adminApi";
import { Fragment, useCallback, useEffect, useState } from "react";

const LEAD_TIER_KEYS = ["HOT_VIP", "WARM", "COLD_NURTURE"] as const;
const CHANNEL_SOURCES = [
  { key: "inquiry_ingest" as const, label: "Homepage / inquiry ingest" },
  { key: "manual_create" as const, label: "Manual CRM lead" },
];

function listToComma(arr?: string[]) {
  return (arr ?? []).join(", ");
}

function commaToList(raw: string) {
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function formatMax(max: number | null | undefined) {
  if (max === null || max === undefined) return "Unlimited";
  return String(max);
}

export default function AdminCrmAgentSettings() {
  const [agents, setAgents] = useState<CrmAgentSettingsRecord[]>([]);
  const [autoAssign, setAutoAssign] = useState<CrmAutoAssignConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [savingAgentId, setSavingAgentId] = useState<string | null>(null);
  const [fileMode, setFileMode] = useState(false);
  const [pools, setPools] = useState<CrmAssignmentPool[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchCrmAgentSettings();
      setAgents(data.agents ?? []);
      setAutoAssign(data.autoAssign);
      setPools(data.pools ?? []);
      setFileMode(Boolean(data.fileMode));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load CRM agent settings.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function savePolicy() {
    if (!autoAssign) return;
    setSavingPolicy(true);
    setError("");
    try {
      const { autoAssign: next } = await patchCrmAutoAssignSettings(autoAssign);
      setAutoAssign(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save auto-assign settings.");
    } finally {
      setSavingPolicy(false);
    }
  }

  async function saveAgent(agent: CrmAgentSettingsRecord) {
    setSavingAgentId(agent.id);
    setError("");
    try {
      const { agent: updated } = await patchCrmAgentSettings(agent.id, {
        maxActiveLeads: agent.maxActiveLeads,
        autoAssignEnabled: agent.autoAssignEnabled,
        weight: agent.weight,
        sortOrder: agent.sortOrder,
        assignmentPoolId: agent.assignmentPoolId,
        allowedDestinations: agent.allowedDestinations,
        excludedDestinations: agent.excludedDestinations,
        allowedLeadTiers: agent.allowedLeadTiers,
        agentLevel: agent.agentLevel,
        locale: agent.locale,
        timezone: agent.timezone,
        shiftStart: agent.shiftStart,
        shiftEnd: agent.shiftEnd,
      });
      setAgents((list) => list.map((a) => (a.id === updated.id ? updated : a)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save agent.");
    } finally {
      setSavingAgentId(null);
    }
  }

  return (
    <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-ocean">CRM agents &amp; auto-assignment</h2>
      <p className="mt-2 text-sm text-slate-600">
        Lead capacity counts all non-closed deals per assignee. New inquiries use the policy below when
        auto-assign is enabled.
      </p>

      {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}
      {fileMode ? (
        <p className="mt-4 text-sm text-amber-800">
          Database not configured — agent settings are read-only in file mode. Auto-assign still uses
          defaults.
        </p>
      ) : null}

      {loading ? (
        <p className="mt-4 text-sm text-slate-500">Loading…</p>
      ) : (
        <>
          {autoAssign ? (
            <div className="mt-6 rounded-lg border border-slate-100 bg-slate-50 p-4">
              <h3 className="text-sm font-semibold text-slate-800">Auto-assignment policy</h3>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={autoAssign.enabled}
                    onChange={(e) =>
                      setAutoAssign((c) => (c ? { ...c, enabled: e.target.checked } : c))
                    }
                    disabled={fileMode}
                  />
                  Enable auto-assignment
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">Strategy</span>
                  <select
                    value={autoAssign.strategy}
                    onChange={(e) =>
                      setAutoAssign((c) =>
                        c
                          ? {
                              ...c,
                              strategy: e.target.value as CrmAutoAssignConfig["strategy"],
                            }
                          : c,
                      )
                    }
                    disabled={fileMode}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
                  >
                    <option value="round_robin">Round robin</option>
                    <option value="least_load">Least load</option>
                    <option value="weighted_round_robin">Weighted round robin</option>
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">Default max active leads (new agents)</span>
                  <input
                    type="number"
                    min={1}
                    value={autoAssign.defaultMaxActiveLeads ?? ""}
                    placeholder="Unlimited"
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      setAutoAssign((c) =>
                        c
                          ? {
                              ...c,
                              defaultMaxActiveLeads: raw === "" ? null : Number(raw),
                            }
                          : c,
                      );
                    }}
                    disabled={fileMode}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium text-slate-700">When all agents at capacity</span>
                  <select
                    value={autoAssign.fallbackWhenAllAtCapacity}
                    onChange={(e) =>
                      setAutoAssign((c) =>
                        c
                          ? {
                              ...c,
                              fallbackWhenAllAtCapacity: e.target
                                .value as CrmAutoAssignConfig["fallbackWhenAllAtCapacity"],
                            }
                          : c,
                      )
                    }
                    disabled={fileMode}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
                  >
                    <option value="team_lead">Assign team lead</option>
                    <option value="unassigned">Leave unassigned</option>
                  </select>
                </label>
              </div>
              <div className="mt-3 flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={autoAssign.applyOn.includes("inquiry_ingest")}
                    onChange={(e) =>
                      setAutoAssign((c) => {
                        if (!c) return c;
                        const set = new Set(c.applyOn);
                        if (e.target.checked) set.add("inquiry_ingest");
                        else set.delete("inquiry_ingest");
                        return { ...c, applyOn: [...set] };
                      })
                    }
                    disabled={fileMode}
                  />
                  Homepage / inquiry ingest
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={autoAssign.applyOn.includes("manual_create")}
                    onChange={(e) =>
                      setAutoAssign((c) => {
                        if (!c) return c;
                        const set = new Set(c.applyOn);
                        if (e.target.checked) set.add("manual_create");
                        else set.delete("manual_create");
                        return { ...c, applyOn: [...set] };
                      })
                    }
                    disabled={fileMode}
                  />
                  Manual CRM lead create
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={autoAssign.skipAgentsAtCapacity}
                    onChange={(e) =>
                      setAutoAssign((c) => (c ? { ...c, skipAgentsAtCapacity: e.target.checked } : c))
                    }
                    disabled={fileMode}
                  />
                  Skip agents at capacity
                </label>
              </div>
              {autoAssign ? (
                <AdvancedRoutingPanels
                  autoAssign={autoAssign}
                  setAutoAssign={setAutoAssign}
                  pools={pools}
                  fileMode={fileMode}
                />
              ) : null}

              {!fileMode ? (
                <button
                  type="button"
                  disabled={savingPolicy}
                  onClick={savePolicy}
                  className="mt-4 rounded-lg bg-ocean px-4 py-2 text-sm font-semibold text-white hover:bg-ocean/90 disabled:opacity-60"
                >
                  {savingPolicy ? "Saving…" : "Save policy"}
                </button>
              ) : null}
            </div>
          ) : null}

          <AgentsSettingsTable
            agents={agents}
            pools={pools}
            savingAgentId={savingAgentId}
            fileMode={fileMode}
            onChange={(id: string, patch: Partial<CrmAgentSettingsRecord>) =>
              setAgents((list) =>
                list.map((a) => (a.id === id ? { ...a, ...patch } : a)),
              )
            }
            onSave={saveAgent}
          />
        </>
      )}
    </section>
  );
}

function StrategySelect({
  value,
  disabled,
  onChange,
  className,
}: {
  value: string | null;
  disabled: boolean;
  onChange: (v: string | null) => void;
  className?: string;
}) {
  return (
    <select
      disabled={disabled}
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value === "" ? null : e.target.value)}
      className={className ?? "mt-1 w-full rounded border border-slate-200 px-2 py-1"}
    >
      <option value="">Use global strategy</option>
      <option value="round_robin">Round robin</option>
      <option value="least_load">Least load</option>
      <option value="weighted_round_robin">Weighted round robin</option>
    </select>
  );
}

function PoolSelect({
  pools,
  value,
  disabled,
  onChange,
  allowEmpty,
  emptyLabel,
  className,
}: {
  pools: CrmAssignmentPool[];
  value: string;
  disabled: boolean;
  onChange: (v: string) => void;
  allowEmpty?: boolean;
  emptyLabel?: string;
  className?: string;
}) {
  return (
    <select
      disabled={disabled}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={className ?? "mt-1 w-full rounded border border-slate-200 px-2 py-1"}
    >
      {allowEmpty ? <option value="">{emptyLabel ?? "—"}</option> : null}
      {pools.map((p) => (
        <option key={p.id} value={p.id}>
          {p.label} ({p.id})
        </option>
      ))}
    </select>
  );
}

function updateTierPoolMap(
  prev: CrmAutoAssignConfig,
  tier: string,
  poolId: string,
): CrmAutoAssignConfig {
  const nextMap = { ...prev.routing.tierPoolMap };
  const id = poolId.trim();
  if (id) nextMap[tier] = id;
  else delete nextMap[tier];
  return { ...prev, routing: { ...prev.routing, tierPoolMap: nextMap } };
}

function AdvancedRoutingPanels({
  autoAssign,
  setAutoAssign,
  pools,
  fileMode,
}: {
  autoAssign: CrmAutoAssignConfig;
  setAutoAssign: React.Dispatch<React.SetStateAction<CrmAutoAssignConfig | null>>;
  pools: CrmAssignmentPool[];
  fileMode: boolean;
}) {
  return (
  <div className="mt-4 space-y-2">
    <details className="rounded border border-slate-200 bg-white p-3 text-sm">
      <summary className="cursor-pointer font-medium text-slate-800">Capacity semantics</summary>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <label className="block">
          Count mode
          <select
            disabled={fileMode}
            value={autoAssign.capacity.countMode}
            onChange={(e) =>
              setAutoAssign((c) =>
                c
                  ? {
                      ...c,
                      capacity: {
                        ...c.capacity,
                        countMode: e.target.value as CrmAutoAssignConfig["capacity"]["countMode"],
                      },
                    }
                  : c,
              )
            }
            className="mt-1 w-full rounded border border-slate-200 px-2 py-1"
          >
            <option value="all_non_closed">All non-closed</option>
            <option value="active_pipeline">Active pipeline only</option>
          </select>
        </label>
        <label className="block">
          Reserved headroom (slots)
          <input
            type="number"
            min={0}
            disabled={fileMode}
            value={autoAssign.capacity.reservedHeadroom}
            onChange={(e) =>
              setAutoAssign((c) =>
                c
                  ? {
                      ...c,
                      capacity: {
                        ...c.capacity,
                        reservedHeadroom: Number(e.target.value) || 0,
                      },
                    }
                  : c,
              )
            }
            className="mt-1 w-full rounded border border-slate-200 px-2 py-1"
          />
        </label>
        <label className="block">
          Ingest cap period
          <select
            disabled={fileMode}
            value={autoAssign.capacity.ingestCapPeriod}
            onChange={(e) =>
              setAutoAssign((c) =>
                c
                  ? {
                      ...c,
                      capacity: {
                        ...c.capacity,
                        ingestCapPeriod: e.target.value as CrmAutoAssignConfig["capacity"]["ingestCapPeriod"],
                      },
                    }
                  : c,
              )
            }
            className="mt-1 w-full rounded border border-slate-200 px-2 py-1"
          >
            <option value="none">None</option>
            <option value="day">Per day</option>
            <option value="week">Per week</option>
          </select>
        </label>
        <label className="block">
          Max ingests per agent
          <input
            type="number"
            min={1}
            disabled={fileMode}
            value={autoAssign.capacity.ingestCapMax ?? ""}
            onChange={(e) =>
              setAutoAssign((c) =>
                c
                  ? {
                      ...c,
                      capacity: {
                        ...c.capacity,
                        ingestCapMax: e.target.value === "" ? null : Number(e.target.value),
                      },
                    }
                  : c,
              )
            }
            className="mt-1 w-full rounded border border-slate-200 px-2 py-1"
          />
        </label>
      </div>
    </details>

    <details className="rounded border border-slate-200 bg-white p-3 text-sm" open>
      <summary className="cursor-pointer font-medium text-slate-800">Routing &amp; pools</summary>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <label className="block">
          Default pool
          <PoolSelect
            pools={pools}
            disabled={fileMode}
            value={autoAssign.routing.defaultPoolId}
            onChange={(v) =>
              setAutoAssign((c) =>
                c ? { ...c, routing: { ...c.routing, defaultPoolId: v || "default" } } : c,
              )
            }
          />
        </label>
        <label className="flex items-end gap-2 pb-1">
          <input
            type="checkbox"
            disabled={fileMode}
            checked={autoAssign.routing.matchLocale}
            onChange={(e) =>
              setAutoAssign((c) =>
                c ? { ...c, routing: { ...c.routing, matchLocale: e.target.checked } } : c,
              )
            }
          />
          Match agent locale to trip locale
        </label>
      </div>

      <p className="mt-4 text-xs font-medium uppercase tracking-wide text-slate-500">
        Lead tier → assignment pool
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Leave empty to use default pool. Agents must belong to the target pool (column below).
      </p>
      <div className="mt-2 grid gap-3 md:grid-cols-3">
        {LEAD_TIER_KEYS.map((tier) => (
          <label key={tier} className="block text-xs">
            <span className="font-medium text-slate-700">{tier.replace(/_/g, " ")}</span>
            <PoolSelect
              pools={pools}
              allowEmpty
              emptyLabel="Default pool"
              disabled={fileMode}
              value={autoAssign.routing.tierPoolMap[tier] ?? ""}
              onChange={(v) =>
                setAutoAssign((c) => (c ? updateTierPoolMap(c, tier, v) : c))
              }
            />
          </label>
        ))}
      </div>

      <p className="mt-4 text-xs font-medium uppercase tracking-wide text-slate-500">
        Channel overrides
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Optional pool and strategy per ingest source (overrides global strategy when set).
      </p>
      <div className="mt-2 grid gap-4 md:grid-cols-2">
        {CHANNEL_SOURCES.map(({ key, label }) => {
          const rule = autoAssign.routing.channelRules[key] ?? {
            poolId: "default",
            strategy: null,
          };
          return (
            <div key={key} className="rounded border border-slate-100 bg-slate-50 p-3">
              <p className="text-xs font-semibold text-slate-800">{label}</p>
              <label className="mt-2 block text-xs">
                Pool
                <PoolSelect
                  pools={pools}
                  disabled={fileMode}
                  value={rule.poolId}
                  onChange={(poolId) =>
                    setAutoAssign((c) =>
                      c
                        ? {
                            ...c,
                            routing: {
                              ...c.routing,
                              channelRules: {
                                ...c.routing.channelRules,
                                [key]: { ...rule, poolId },
                              },
                            },
                          }
                        : c,
                    )
                  }
                />
              </label>
              <label className="mt-2 block text-xs">
                Strategy
                <StrategySelect
                  disabled={fileMode}
                  value={rule.strategy}
                  onChange={(strategy) =>
                    setAutoAssign((c) =>
                      c
                        ? {
                            ...c,
                            routing: {
                              ...c.routing,
                              channelRules: {
                                ...c.routing.channelRules,
                                [key]: { ...rule, strategy },
                              },
                            },
                          }
                        : c,
                    )
                  }
                />
              </label>
            </div>
          );
        })}
      </div>
    </details>

    <details className="rounded border border-slate-200 bg-white p-3 text-sm">
      <summary className="cursor-pointer font-medium text-slate-800">Time &amp; availability</summary>
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <label className="flex items-center gap-2 md:col-span-2">
          <input
            type="checkbox"
            disabled={fileMode}
            checked={autoAssign.availability.enabled}
            onChange={(e) =>
              setAutoAssign((c) =>
                c
                  ? {
                      ...c,
                      availability: { ...c.availability, enabled: e.target.checked },
                    }
                  : c,
              )
            }
          />
          Enforce org shift window for auto-assign
        </label>
        <label className="block">
          Timezone
          <input
            disabled={fileMode}
            value={autoAssign.availability.timezone}
            onChange={(e) =>
              setAutoAssign((c) =>
                c
                  ? {
                      ...c,
                      availability: { ...c.availability, timezone: e.target.value },
                    }
                  : c,
              )
            }
            className="mt-1 w-full rounded border border-slate-200 px-2 py-1"
          />
        </label>
        <label className="block">
          Outside hours
          <select
            disabled={fileMode}
            value={autoAssign.availability.outsideShiftAction}
            onChange={(e) =>
              setAutoAssign((c) =>
                c
                  ? {
                      ...c,
                      availability: {
                        ...c.availability,
                        outsideShiftAction: e.target
                          .value as CrmAutoAssignConfig["availability"]["outsideShiftAction"],
                      },
                    }
                  : c,
              )
            }
            className="mt-1 w-full rounded border border-slate-200 px-2 py-1"
          >
            <option value="team_lead">Team lead</option>
            <option value="unassigned">Unassigned</option>
            <option value="none">No override</option>
          </select>
        </label>
      </div>
    </details>
  </div>
  );
}

function AgentsSettingsTable({
  agents,
  pools,
  savingAgentId,
  fileMode,
  onChange,
  onSave,
}: {
  agents: CrmAgentSettingsRecord[];
  pools: CrmAssignmentPool[];
  savingAgentId: string | null;
  fileMode: boolean;
  onChange: (id: string, patch: Partial<CrmAgentSettingsRecord>) => void;
  onSave: (agent: CrmAgentSettingsRecord) => void;
}) {
  if (agents.length === 0) {
    return <p className="mt-6 text-sm text-slate-500">No CRM agents yet — grant CRM access in team accounts.</p>;
  }

  return (
    <div className="mt-6 overflow-x-auto">
      <table className="min-w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
            <th className="py-2 pr-4">Agent</th>
            <th className="py-2 pr-4">Load</th>
            <th className="py-2 pr-4">Max</th>
            <th className="py-2 pr-4">Pool</th>
            <th className="py-2 pr-4">Level</th>
            <th className="py-2 pr-4">Auto</th>
            <th className="py-2 pr-4">Order</th>
            <th className="py-2 pr-4" />
          </tr>
        </thead>
        <tbody>
          {agents.map((agent) => (
            <Fragment key={agent.id}>
            <tr className="border-b border-slate-100">
              <td className="py-3 pr-4">
                <p className="font-medium text-slate-800">
                  {agent.displayName}
                  {agent.isTeamLead ? (
                    <span className="ml-2 text-xs text-slate-500">team lead</span>
                  ) : null}
                </p>
                <p className="text-xs text-slate-500">@{agent.id}</p>
              </td>
              <td className="py-3 pr-4">
                <span className={agent.atCapacity ? "font-semibold text-amber-700" : "text-slate-700"}>
                  {agent.activeLoad}
                  {agent.maxActiveLeads != null ? ` / ${agent.maxActiveLeads}` : ""}
                </span>
              </td>
              <td className="py-3 pr-4">
                {agent.isTeamLead ? (
                  <span className="text-slate-400">—</span>
                ) : (
                  <input
                    type="number"
                    min={1}
                    disabled={fileMode}
                    placeholder={formatMax(agent.maxActiveLeads)}
                    value={agent.maxActiveLeads ?? ""}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      onChange(agent.id, {
                        maxActiveLeads: raw === "" ? null : Number(raw),
                      });
                    }}
                    className="w-24 rounded border border-slate-200 px-2 py-1"
                  />
                )}
              </td>
              <td className="py-3 pr-4">
                {agent.isTeamLead ? (
                  <span className="text-slate-400">—</span>
                ) : (
                  <select
                    disabled={fileMode}
                    value={agent.assignmentPoolId ?? "default"}
                    onChange={(e) => onChange(agent.id, { assignmentPoolId: e.target.value })}
                    className="max-w-[8rem] rounded border border-slate-200 px-1 py-1 text-xs"
                  >
                    {pools.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                )}
              </td>
              <td className="py-3 pr-4">
                {agent.isTeamLead ? (
                  <span className="text-slate-400">—</span>
                ) : (
                  <select
                    disabled={fileMode}
                    value={agent.agentLevel ?? "any"}
                    onChange={(e) => onChange(agent.id, { agentLevel: e.target.value })}
                    className="rounded border border-slate-200 px-1 py-1 text-xs"
                  >
                    <option value="any">Any</option>
                    <option value="junior">Junior</option>
                    <option value="senior">Senior</option>
                  </select>
                )}
              </td>
              <td className="py-3 pr-4">
                {agent.isTeamLead ? (
                  <span className="text-slate-400">—</span>
                ) : (
                  <input
                    type="checkbox"
                    disabled={fileMode}
                    checked={agent.autoAssignEnabled}
                    onChange={(e) => onChange(agent.id, { autoAssignEnabled: e.target.checked })}
                  />
                )}
              </td>
              <td className="py-3 pr-4">
                <input
                  type="number"
                  disabled={fileMode || agent.isTeamLead}
                  value={agent.sortOrder}
                  onChange={(e) =>
                    onChange(agent.id, { sortOrder: Number(e.target.value) || 0 })
                  }
                  className="w-16 rounded border border-slate-200 px-2 py-1"
                />
              </td>
              <td className="py-3 pr-4">
                {!agent.isTeamLead && !fileMode ? (
                  <button
                    type="button"
                    disabled={savingAgentId === agent.id}
                    onClick={() => onSave(agent)}
                    className="rounded border border-slate-200 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {savingAgentId === agent.id ? "…" : "Save"}
                  </button>
                ) : null}
              </td>
            </tr>
            {!agent.isTeamLead ? (
              <tr className="border-b border-slate-100 bg-slate-50/60">
                <td colSpan={8} className="px-3 py-3">
                  <p className="text-xs font-medium text-slate-600">Routing scope (comma-separated)</p>
                  <div className="mt-2 grid gap-2 md:grid-cols-3">
                    <label className="block text-xs text-slate-600">
                      Allowed destinations
                      <input
                        disabled={fileMode}
                        placeholder="bali, thailand, europe"
                        value={listToComma(agent.allowedDestinations)}
                        onChange={(e) =>
                          onChange(agent.id, {
                            allowedDestinations: commaToList(e.target.value),
                          })
                        }
                        className="mt-1 w-full rounded border border-slate-200 px-2 py-1 text-sm"
                      />
                    </label>
                    <label className="block text-xs text-slate-600">
                      Excluded destinations
                      <input
                        disabled={fileMode}
                        placeholder="optional"
                        value={listToComma(agent.excludedDestinations)}
                        onChange={(e) =>
                          onChange(agent.id, {
                            excludedDestinations: commaToList(e.target.value),
                          })
                        }
                        className="mt-1 w-full rounded border border-slate-200 px-2 py-1 text-sm"
                      />
                    </label>
                    <label className="block text-xs text-slate-600">
                      Allowed lead tiers
                      <input
                        disabled={fileMode}
                        placeholder="HOT_VIP,WARM (empty = all)"
                        value={listToComma(agent.allowedLeadTiers)}
                        onChange={(e) =>
                          onChange(agent.id, {
                            allowedLeadTiers: commaToList(e.target.value),
                          })
                        }
                        className="mt-1 w-full rounded border border-slate-200 px-2 py-1 text-sm"
                      />
                    </label>
                  </div>
                  <div className="mt-2 grid gap-2 md:grid-cols-4">
                    <label className="block text-xs text-slate-600">
                      Locale
                      <input
                        disabled={fileMode}
                        placeholder="en-IN"
                        value={agent.locale ?? ""}
                        onChange={(e) => onChange(agent.id, { locale: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-200 px-2 py-1 text-sm"
                      />
                    </label>
                    <label className="block text-xs text-slate-600">
                      Timezone
                      <input
                        disabled={fileMode}
                        placeholder="Asia/Kolkata"
                        value={agent.timezone ?? ""}
                        onChange={(e) => onChange(agent.id, { timezone: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-200 px-2 py-1 text-sm"
                      />
                    </label>
                    <label className="block text-xs text-slate-600">
                      Shift start
                      <input
                        disabled={fileMode}
                        placeholder="09:00"
                        value={agent.shiftStart ?? ""}
                        onChange={(e) => onChange(agent.id, { shiftStart: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-200 px-2 py-1 text-sm"
                      />
                    </label>
                    <label className="block text-xs text-slate-600">
                      Shift end
                      <input
                        disabled={fileMode}
                        placeholder="21:00"
                        value={agent.shiftEnd ?? ""}
                        onChange={(e) => onChange(agent.id, { shiftEnd: e.target.value })}
                        className="mt-1 w-full rounded border border-slate-200 px-2 py-1 text-sm"
                      />
                    </label>
                  </div>
                </td>
              </tr>
            ) : null}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
