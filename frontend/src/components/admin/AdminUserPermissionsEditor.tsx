"use client";

import { useState } from "react";
import {
  ADMIN_PERMISSION_KEYS,
  ADMIN_PERMISSION_LABELS,
  type AdminPermission,
} from "@/lib/adminPermissions";
import type { AdminCrmRole, AdminRolePresetMeta, AdminUserRecord } from "@/lib/adminApi";
import type { CrmTeamRecord } from "@/lib/adminCrmApi";
import AdminCrmUserFields from "@/components/admin/AdminCrmUserFields";

type Props = {
  user: AdminUserRecord;
  presets: AdminRolePresetMeta[];
  teams: CrmTeamRecord[];
  onSave: (body: {
    permissions: AdminPermission[];
    isSuperAdmin: boolean;
    displayName?: string;
    crmRole?: AdminCrmRole;
    teamId?: string | null;
    employmentType?: "full_time" | "part_time";
  }) => Promise<void>;
  onCancel: () => void;
  saving: boolean;
};

export default function AdminUserPermissionsEditor({
  user,
  presets,
  teams,
  onSave,
  onCancel,
  saving,
}: Props) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [isSuperAdmin, setIsSuperAdmin] = useState(user.isSuperAdmin);
  const [permissions, setPermissions] = useState<AdminPermission[]>(user.permissions);
  const [presetKey, setPresetKey] = useState("custom");
  const [crmRole, setCrmRole] = useState<AdminCrmRole>(user.crmRole ?? "travel_expert");
  const [teamId, setTeamId] = useState<string | null>(user.teamId ?? null);
  const [employmentType, setEmploymentType] = useState<"full_time" | "part_time">(
    user.employmentType ?? "full_time",
  );

  function applyPreset(key: string) {
    setPresetKey(key);
    if (key === "custom") return;
    const preset = presets.find((p) => p.key === key);
    if (!preset) return;
    setIsSuperAdmin(preset.isSuperAdmin);
    setPermissions(preset.permissions);
  }

  function togglePermission(key: AdminPermission) {
    setPresetKey("custom");
    setPermissions((current) =>
      current.includes(key) ? current.filter((p) => p !== key) : [...current, key],
    );
  }

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-sm font-semibold text-ocean">Edit access for @{user.username}</p>
      <label className="mt-3 block text-sm">
        <span className="font-medium text-slate-700">Display name</span>
        <input
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
        />
      </label>
      <label className="mt-3 block text-sm">
        <span className="font-medium text-slate-700">Apply role preset</span>
        <select
          value={presetKey}
          onChange={(e) => applyPreset(e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2"
        >
          {presets.map((p) => (
            <option key={p.key} value={p.key}>{p.label}</option>
          ))}
          <option value="custom">Custom permissions</option>
        </select>
      </label>
      <label className="mt-3 flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isSuperAdmin}
          onChange={(e) => {
            setIsSuperAdmin(e.target.checked);
            setPresetKey("custom");
            if (e.target.checked) {
              setPermissions([...ADMIN_PERMISSION_KEYS]);
            }
          }}
        />
        <span>Super admin (includes Team &amp; access)</span>
      </label>
      <AdminCrmUserFields
        crmRole={crmRole}
        teamId={teamId}
        employmentType={employmentType}
        teams={teams}
        onChange={(next) => {
          if (next.crmRole) setCrmRole(next.crmRole);
          if (next.teamId !== undefined) setTeamId(next.teamId);
          if (next.employmentType) setEmploymentType(next.employmentType);
        }}
      />
      {!isSuperAdmin && (
        <div className="mt-4">
          <p className="text-sm font-medium text-slate-700">Permissions</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {ADMIN_PERMISSION_KEYS.map((key) => (
              <label key={key} className="flex items-start gap-2 text-sm text-slate-600">
                <input
                  type="checkbox"
                  checked={permissions.includes(key)}
                  onChange={() => togglePermission(key)}
                />
                <span>{ADMIN_PERMISSION_LABELS[key]}</span>
              </label>
            ))}
          </div>
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() =>
            onSave({
              displayName: displayName.trim(),
              isSuperAdmin,
              permissions: isSuperAdmin ? [...ADMIN_PERMISSION_KEYS] : permissions,
              crmRole,
              teamId,
              employmentType,
            })
          }
          className="rounded-lg bg-coral px-4 py-2 text-sm font-semibold text-white hover:bg-coral-hover disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save access"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-white"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
