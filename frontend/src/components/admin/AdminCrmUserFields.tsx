"use client";

import type { CrmRole } from "@/lib/adminPermissions";
import type { CrmTeamRecord } from "@/lib/adminCrmApi";

const CRM_ROLE_LABELS: Record<CrmRole, string> = {
  admin: "CRM admin",
  team_lead: "Team lead",
  lqe: "Lead qualification (LQE)",
  travel_expert: "Travel expert",
};

export default function AdminCrmUserFields({
  crmRole,
  teamId,
  employmentType,
  teams,
  onChange,
}: {
  crmRole: CrmRole;
  teamId: string | null;
  employmentType: "full_time" | "part_time";
  teams: CrmTeamRecord[];
  onChange: (next: {
    crmRole?: CrmRole;
    teamId?: string | null;
    employmentType?: "full_time" | "part_time";
  }) => void;
}) {
  return (
    <div className="mt-4 grid gap-3 rounded-lg border border-slate-100 bg-slate-50/80 p-4 sm:grid-cols-3">
      <label className="block text-sm">
        <span className="font-medium text-slate-700">CRM role</span>
        <select
          value={crmRole}
          onChange={(e) => onChange({ crmRole: e.target.value as CrmRole })}
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
        >
          {(Object.keys(CRM_ROLE_LABELS) as CrmRole[]).map((r) => (
            <option key={r} value={r}>
              {CRM_ROLE_LABELS[r]}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        <span className="font-medium text-slate-700">Team</span>
        <select
          value={teamId ?? ""}
          onChange={(e) => onChange({ teamId: e.target.value || null })}
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
        >
          <option value="">Default team</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        <span className="font-medium text-slate-700">Employment</span>
        <select
          value={employmentType}
          onChange={(e) =>
            onChange({ employmentType: e.target.value as "full_time" | "part_time" })
          }
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
        >
          <option value="full_time">Full-time</option>
          <option value="part_time">Part-time</option>
        </select>
      </label>
    </div>
  );
}