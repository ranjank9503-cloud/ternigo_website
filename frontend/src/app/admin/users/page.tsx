"use client";

import AdminShell from "@/components/admin/AdminShell";
import {
  ADMIN_PERMISSION_KEYS,
  ADMIN_PERMISSION_LABELS,
  hasAdminPermission,
  type AdminPermission,
} from "@/lib/adminPermissions";
import {
  createAdminUserRecord,
  fetchAdminUsers,
  fetchAdminUsersMeta,
  updateAdminUserRecord,
  type AdminRolePresetMeta,
  type AdminUserRecord,
} from "@/lib/adminApi";
import AdminUserPermissionsEditor from "@/components/admin/AdminUserPermissionsEditor";
import AdminTravelerWalletPanel from "@/components/admin/AdminTravelerWalletPanel";
import AdminCrmAgentSettings from "@/components/admin/AdminCrmAgentSettings";
import AdminCrmUserFields from "@/components/admin/AdminCrmUserFields";
import type { AdminCrmRole } from "@/lib/adminApi";
import { fetchCrmTeams, type CrmTeamRecord } from "@/lib/adminCrmApi";
import { getAdminSession } from "@/lib/adminSession";
import { useCallback, useEffect, useState } from "react";

type CreateForm = {
  username: string;
  password: string;
  displayName: string;
  rolePreset: string;
  permissions: AdminPermission[];
  isSuperAdmin: boolean;
  crmRole: AdminCrmRole;
  teamId: string | null;
  employmentType: "full_time" | "part_time";
};

const emptyCreate: CreateForm = {
  username: "",
  password: "",
  displayName: "",
  rolePreset: "crm_agent",
  permissions: [],
  isSuperAdmin: false,
  crmRole: "travel_expert",
  teamId: null,
  employmentType: "full_time",
};

export default function AdminUsersPage() {
  const profile = getAdminSession();
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [presets, setPresets] = useState<AdminRolePresetMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [createForm, setCreateForm] = useState<CreateForm>(emptyCreate);
  const [saving, setSaving] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [savingAccess, setSavingAccess] = useState(false);
  const [crmTeams, setCrmTeams] = useState<CrmTeamRecord[]>([]);

  const canManage = hasAdminPermission(profile, "users");
  const isSuperAdmin = Boolean(profile?.isSuperAdmin);

  const load = useCallback(async () => {
    if (!canManage) return;
    setLoading(true);
    setError("");
    try {
      const [list, meta, teams] = await Promise.all([
        fetchAdminUsers(),
        fetchAdminUsersMeta(),
        fetchCrmTeams().catch(() => [] as CrmTeamRecord[]),
      ]);
      setUsers(list);
      setPresets(meta.rolePresets);
      setCrmTeams(teams);
      const defaultPreset = meta.rolePresets.find((p) => p.key === "crm_agent");
      if (defaultPreset) {
        setCreateForm((f) => ({
          ...f,
          permissions: defaultPreset.permissions,
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load users.");
    } finally {
      setLoading(false);
    }
  }, [canManage]);

  useEffect(() => {
    if (canManage) load();
  }, [canManage, load]);

  function applyPresetToCreate(presetKey: string) {
    const preset = presets.find((p) => p.key === presetKey);
    if (!preset) return;
    setCreateForm((f) => ({
      ...f,
      rolePreset: presetKey,
      isSuperAdmin: preset.isSuperAdmin,
      permissions: preset.permissions,
    }));
  }

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const body = {
        username: createForm.username.trim(),
        password: createForm.password,
        displayName: createForm.displayName.trim(),
        rolePreset:
          createForm.isSuperAdmin || createForm.rolePreset === "custom"
            ? undefined
            : createForm.rolePreset,
        isSuperAdmin: createForm.isSuperAdmin,
        permissions:
          createForm.isSuperAdmin || createForm.rolePreset !== "custom"
            ? undefined
            : createForm.permissions,
        crmRole: createForm.crmRole,
        teamId: createForm.teamId,
        employmentType: createForm.employmentType,
      };
      await createAdminUserRecord(body).then((r) => r.user);
      setCreateForm(emptyCreate);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create user.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(user: AdminUserRecord) {
    setError("");
    try {
      await updateAdminUserRecord(user.id, { isActive: !user.isActive });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update user.");
    }
  }

  async function saveUserAccess(
    userId: string,
    body: {
      permissions: AdminPermission[];
      isSuperAdmin: boolean;
      displayName?: string;
      crmRole?: AdminCrmRole;
      teamId?: string | null;
      employmentType?: "full_time" | "part_time";
    },
  ) {
    setSavingAccess(true);
    setError("");
    try {
      await updateAdminUserRecord(userId, {
        displayName: body.displayName,
        isSuperAdmin: body.isSuperAdmin,
        permissions: body.permissions,
        crmRole: body.crmRole,
        teamId: body.teamId,
        employmentType: body.employmentType,
      });
      setEditingUserId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save access.");
    } finally {
      setSavingAccess(false);
    }
  }

  async function resetPassword(user: AdminUserRecord) {
    const next = window.prompt(`New password for ${user.username} (min 8 characters):`);
    if (!next) return;
    setError("");
    try {
      await updateAdminUserRecord(user.id, { password: next });
      window.alert("Password updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset password.");
    }
  }

  if (!canManage) {
    return (
      <AdminShell>
        <p className="text-slate-600">You do not have permission to manage admin users.</p>
      </AdminShell>
    );
  }

  return (
    <AdminShell>
      <div className="mx-auto max-w-4xl">
        <h1 className="text-2xl font-bold text-ocean">Admin users</h1>
        <p className="mt-2 text-sm text-slate-600">
          Create team logins with passwords and control which areas of the admin panel each person can
          access.
        </p>

        {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-ocean">Create user</h2>
          <form onSubmit={onCreate} className="mt-4 grid gap-4 md:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Username</span>
              <input
                required
                minLength={3}
                value={createForm.username}
                onChange={(e) => setCreateForm((f) => ({ ...f, username: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
                autoComplete="off"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-slate-700">Password</span>
              <input
                required
                type="password"
                minLength={8}
                value={createForm.password}
                onChange={(e) => setCreateForm((f) => ({ ...f, password: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
                autoComplete="new-password"
              />
            </label>
            <label className="block text-sm md:col-span-2">
              <span className="font-medium text-slate-700">Display name</span>
              <input
                value={createForm.displayName}
                onChange={(e) => setCreateForm((f) => ({ ...f, displayName: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              />
            </label>
            <label className="block text-sm md:col-span-2">
              <span className="font-medium text-slate-700">Role preset</span>
              <select
                value={createForm.rolePreset}
                onChange={(e) => {
                  applyPresetToCreate(e.target.value);
                }}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2"
              >
                {presets.map((p) => (
                  <option key={p.key} value={p.key}>{p.label}</option>
                ))}
                <option value="custom">Custom permissions</option>
              </select>
            </label>
            <div className="md:col-span-2">
              <AdminCrmUserFields
                crmRole={createForm.crmRole}
                teamId={createForm.teamId}
                employmentType={createForm.employmentType}
                teams={crmTeams}
                onChange={(next) =>
                  setCreateForm((f) => ({
                    ...f,
                    ...(next.crmRole ? { crmRole: next.crmRole } : {}),
                    ...(next.teamId !== undefined ? { teamId: next.teamId } : {}),
                    ...(next.employmentType ? { employmentType: next.employmentType } : {}),
                  }))
                }
              />
            </div>
            {profile?.isSuperAdmin && (
              <label className="flex items-center gap-2 text-sm md:col-span-2">
                <input
                  type="checkbox"
                  checked={createForm.isSuperAdmin}
                  onChange={(e) =>
                    setCreateForm((f) => ({
                      ...f,
                      isSuperAdmin: e.target.checked,
                      rolePreset: e.target.checked ? "super_admin" : f.rolePreset,
                    }))
                  }
                />
                <span>Super admin (full access, including user management)</span>
              </label>
            )}
            {createForm.rolePreset === "custom" && !createForm.isSuperAdmin && (
              <div className="md:col-span-2">
                <p className="text-sm font-medium text-slate-700">Permissions</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {ADMIN_PERMISSION_KEYS.map((key) => (
                    <label key={key} className="flex items-start gap-2 text-sm text-slate-600">
                      <input
                        type="checkbox"
                        checked={createForm.permissions.includes(key)}
                        onChange={(e) => {
                          setCreateForm((f) => ({
                            ...f,
                            permissions: e.target.checked
                              ? [...f.permissions, key]
                              : f.permissions.filter((p) => p !== key),
                          }));
                        }}
                      />
                      <span>{ADMIN_PERMISSION_LABELS[key]}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-coral px-4 py-2 text-sm font-semibold text-white hover:bg-coral-hover disabled:opacity-60"
              >
                {saving ? "Creating…" : "Create user"}
              </button>
            </div>
          </form>
        </section>

        {isSuperAdmin ? <AdminTravelerWalletPanel /> : null}

        <AdminCrmAgentSettings />

        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-ocean">Team accounts</h2>
          {loading ? (
            <p className="mt-4 text-sm text-slate-500">Loading…</p>
          ) : users.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No database admin users yet. Env super-admin still works.</p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100">
              {users.map((user) => (
                <li key={user.id} className="py-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="font-medium text-slate-800">
                        {user.displayName || user.username}
                        {!user.isActive && (
                          <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-500">
                            Disabled
                          </span>
                        )}
                        {user.isSuperAdmin && (
                          <span className="ml-2 rounded bg-sky-100 px-2 py-0.5 text-xs text-sky-800">
                            Super admin
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-slate-500">@{user.username}</p>
                      {!user.isSuperAdmin && (
                        <p className="mt-1 text-xs text-slate-400">
                          {user.permissions.map((p) => ADMIN_PERMISSION_LABELS[p]).join(" · ")}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditingUserId((id) => (id === user.id ? null : user.id))
                          }
                          className="rounded-lg border border-ocean/30 px-3 py-1.5 text-sm font-medium text-ocean hover:bg-sky-50"
                        >
                          {editingUserId === user.id ? "Close editor" : "Edit access"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => resetPassword(user)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                      >
                        Reset password
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleActive(user)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50"
                      >
                        {user.isActive ? "Disable" : "Enable"}
                      </button>
                    </div>
                  </div>
                  {isSuperAdmin && editingUserId === user.id && (
                    <AdminUserPermissionsEditor
                      user={user}
                      presets={presets}
                      teams={crmTeams}
                      saving={savingAccess}
                      onCancel={() => setEditingUserId(null)}
                      onSave={(body) => saveUserAccess(user.id, body)}
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
