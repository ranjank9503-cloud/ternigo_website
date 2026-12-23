"use client";

import {
  fetchAdminUsers,
  fetchCrmAgentSettings,
  type AdminUserRecord,
} from "@/lib/adminApi";
import { fetchCrmTeams, type CrmTeamRecord } from "@/lib/adminCrmApi";
import { crmRoleLabel, type CrmRole } from "@/lib/crm/crmRole";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

const ROLE_FILTERS: { id: "all" | CrmRole; label: string }[] = [
  { id: "all", label: "All" },
  { id: "admin", label: "Admin" },
  { id: "team_lead", label: "Team Lead" },
  { id: "travel_expert", label: "Travel Expert" },
  { id: "lqe", label: "Lead Qualification Expert" },
];

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function resolveUserRole(user: AdminUserRecord): CrmRole {
  if (user.crmRole) return user.crmRole;
  if (user.isSuperAdmin) return "admin";
  return "travel_expert";
}

export default function CrmAdminUsersPanel() {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [teams, setTeams] = useState<CrmTeamRecord[]>([]);
  const [capacityById, setCapacityById] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [roleFilter, setRoleFilter] = useState<(typeof ROLE_FILTERS)[number]["id"]>("all");

  const load = useCallback(async () => {
    setError("");
    try {
      const [list, teamList, agentSettings] = await Promise.all([
        fetchAdminUsers(),
        fetchCrmTeams().catch(() => [] as CrmTeamRecord[]),
        fetchCrmAgentSettings().catch(() => null),
      ]);
      setUsers(list);
      setTeams(teamList);
      const cap: Record<string, string> = {};
      for (const a of agentSettings?.agents ?? []) {
        const max = a.maxActiveLeads;
        const loadN = a.activeLoad ?? 0;
        let label = "—";
        if (max != null) {
          const full = a.atCapacity ? " · full" : "";
          label = `${loadN} / ${max}${full}`;
        }
        cap[a.id] = label;
        const key = a.id.toLowerCase();
        cap[key] = label;
      }
      setCapacityById(cap);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users.");
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const teamName = useMemo(() => {
    const map = new Map(teams.map((t) => [t.id, t.name]));
    return (teamId: string | null | undefined) =>
      teamId ? map.get(teamId) ?? teamId : "—";
  }, [teams]);

  const roleCounts = useMemo(() => {
    const c: Record<string, number> = { all: users.length };
    for (const u of users) {
      const r = resolveUserRole(u);
      c[r] = (c[r] ?? 0) + 1;
    }
    return c;
  }, [users]);

  const visible = useMemo(() => {
    if (roleFilter === "all") return users;
    return users.filter((u) => resolveUserRole(u) === roleFilter);
  }, [users, roleFilter]);

  const activeCount = users.filter((u) => u.isActive).length;

  return (
    <div className="flex flex-col gap-5">
      <p className="crm-muted m-0 text-sm">
        {activeCount} active of {users.length} seats · capacity feeds assignment rules
      </p>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter by role">
        {ROLE_FILTERS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={roleFilter === id}
            onClick={() => setRoleFilter(id)}
            className={`crm-chip h-9 min-h-0 cursor-pointer border-0 px-3.5 ${
              roleFilter === id
                ? "bg-[var(--crm-ink)] text-white"
                : "bg-[var(--crm-soft)] text-[var(--crm-ink)]"
            }`}
          >
            {label} · {roleCounts[id] ?? 0}
          </button>
        ))}
      </div>

      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

      <section className="crm-card overflow-hidden" aria-label="Users">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--crm-line)] text-[13px] font-semibold text-[var(--crm-ink-muted)]">
                <th className="px-5 py-3">Name</th>
                <th className="px-3 py-3">Role</th>
                <th className="px-3 py-3">Team</th>
                <th className="px-3 py-3">Destinations</th>
                <th className="px-3 py-3">Capacity</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody>
              {visible.map((user) => {
                const role = resolveUserRole(user);
                const agentCap =
                  capacityById[user.username] ??
                  capacityById[user.username.toLowerCase()] ??
                  capacityById[user.id];
                return (
                  <tr key={user.id} className="border-b border-[var(--crm-line)] last:border-0 hover:bg-[#f8fafc]">
                    <td className="px-5 py-3">
                      <span className="flex items-center gap-2.5">
                        <span className="crm-avatar h-8 w-8 text-xs">{initials(user.displayName || user.username)}</span>
                        <b>{user.displayName || user.username}</b>
                      </span>
                    </td>
                    <td className="px-3 py-3">{crmRoleLabel(role)}</td>
                    <td className="crm-muted px-3 py-3">{teamName(user.teamId)}</td>
                    <td className="crm-muted px-3 py-3 text-[13px]">See agent settings</td>
                    <td
                      className={`px-3 py-3 tabular-nums ${
                        agentCap?.includes("full") ? "font-semibold text-[var(--crm-danger)]" : ""
                      }`}
                    >
                      {agentCap ?? "—"}
                    </td>
                    <td className="px-3 py-3">
                      {!user.isActive ? (
                        <span className="crm-chip crm-chip--upcoming h-[26px] min-h-0">Disabled</span>
                      ) : (
                        <span className="crm-chip bg-[#e3f4f2] text-[var(--crm-success)] h-[26px] min-h-0">
                          ● Active
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <Link
                        href="/admin/users"
                        className="font-semibold text-[var(--crm-accent)]"
                      >
                        Edit
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="crm-card overflow-hidden" aria-labelledby="crm-role-perms">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4 pb-2">
          <h2 id="crm-role-perms" className="font-display m-0 text-lg font-bold">
            Role permissions
          </h2>
          <span className="crm-muted text-sm">Matrix from PRD §2 (read-only)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--crm-line)] text-[13px] font-semibold text-[var(--crm-ink-muted)]">
                <th className="px-5 py-3">Permission</th>
                <th className="px-3 py-3">Admin</th>
                <th className="px-3 py-3">Team Lead</th>
                <th className="px-3 py-3">Travel Expert</th>
                <th className="px-3 py-3">LQE</th>
              </tr>
            </thead>
            <tbody>
              <PermRow label="Sees leads" admin="All" lead="Own team" te="Assigned" lqe="Pre-qualified queue" />
              <PermRow label="Qualify / hand off" admin="✓" lead="✓" te="—" lqe="✓" />
              <PermRow label="Reassign leads" admin="✓" lead="Own team" te="—" lqe="—" />
              <PermRow label="Create & send quotes" admin="✓" lead="✓" te="✓" lqe="—" />
              <PermRow label="Approve discount / margin" admin="✓" lead="✓" te="—" lqe="—" />
              <PermRow label="Change CRM settings" admin="✓" lead="—" te="—" lqe="—" last />
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function PermRow({
  label,
  admin,
  lead,
  te,
  lqe,
  last,
}: {
  label: string;
  admin: string;
  lead: string;
  te: string;
  lqe: string;
  last?: boolean;
}) {
  const ok = (v: string) => (v === "✓" ? "font-semibold text-[var(--crm-success)]" : "crm-muted");
  return (
    <tr className={last ? "" : "border-b border-[var(--crm-line)]"}>
      <td className="px-5 py-3">{label}</td>
      <td className={`px-3 py-3 ${ok(admin)}`}>{admin}</td>
      <td className={`px-3 py-3 ${ok(lead)}`}>{lead}</td>
      <td className={`px-3 py-3 ${ok(te)}`}>{te}</td>
      <td className={`px-3 py-3 ${ok(lqe)}`}>{lqe}</td>
    </tr>
  );
}