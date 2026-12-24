"use client";

import CrmDrawer from "@/components/admin/crm/fm0/CrmDrawer";
import CrmField from "@/components/admin/crm/fm0/CrmField";
import CrmInput from "@/components/admin/crm/fm0/CrmInput";
import CrmSelect from "@/components/admin/crm/fm0/CrmSelect";
import { CrmSpinner } from "@/components/admin/crm/fm0/CrmLoading";
import {
  validateEmail,
  validatePhone,
  validateRequired,
} from "@/components/admin/crm/fm0/crmValidators";
import {
  createAdminUserRecord,
  fetchAdminCatalog,
  patchCrmAgentSettings,
  type AdminCrmRole,
} from "@/lib/adminApi";
import { fetchCrmAgents, fetchCrmTeams, type CrmAgentOption, type CrmTeamRecord } from "@/lib/adminCrmApi";
import { crmRoleLabel, type CrmRole } from "@/lib/crm/crmRole";
import { useEffect, useMemo, useState } from "react";

const CRM_ROLE_OPTIONS: { id: CrmRole; hint: string }[] = [
  { id: "travel_expert", hint: "Plans and books journeys for qualified leads" },
  { id: "lqe", hint: "Calls new leads and qualifies them" },
  { id: "team_lead", hint: "Runs a team, approves discounts and leave" },
  { id: "admin", hint: "Changes settings and automations" },
];

const LANGUAGE_OPTIONS = [
  { id: "en", label: "English" },
  { id: "hi", label: "Hindi" },
  { id: "mr", label: "Marathi" },
  { id: "ta", label: "Tamil" },
  { id: "gu", label: "Gujarati" },
  { id: "ml", label: "Malayalam" },
  { id: "ur", label: "Urdu" },
];

const SHIFT_PRESETS: { id: string; label: string; start: string; end: string }[] = [
  { id: "morning", label: "Morning · 09–18", start: "09:00", end: "18:00" },
  { id: "afternoon", label: "Afternoon · 14–22", start: "14:00", end: "22:00" },
  { id: "flex", label: "Flexible · 10–19", start: "10:00", end: "19:00" },
];

const WEEKLY_OFF_OPTIONS = [
  { value: "sunday", label: "Sunday" },
  { value: "monday", label: "Monday" },
  { value: "saturday", label: "Saturday" },
];

function usernameFromEmail(email: string): string {
  const local = email.split("@")[0] ?? "";
  const cleaned = local.toLowerCase().replace(/[^a-z0-9._-]+/g, ".");
  return cleaned.replace(/^\.+|\.+$/g, "") || "user";
}

function defaultCapacityForRole(role: CrmRole): number {
  if (role === "lqe") return 40;
  if (role === "travel_expert") return 25;
  return 25;
}

function buildAgentMeta(parts: Record<string, string | undefined>): string {
  return Object.entries(parts)
    .filter(([, v]) => v)
    .map(([k, v]) => `${k}:${v}`)
    .join("|");
}

function DestinationTags({
  destinations,
  suggestions,
  onChange,
}: {
  destinations: string[];
  suggestions: string[];
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState("");

  function add(label: string) {
    const v = label.trim();
    if (!v || destinations.some((d) => d.toLowerCase() === v.toLowerCase())) return;
    onChange([...destinations, v]);
    setDraft("");
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-medium text-[var(--crm-ink)]">Destinations</span>
      <div className="flex min-h-11 flex-wrap items-center gap-1.5 rounded-xl border-[1.5px] border-[var(--crm-line-strong)] p-2">
        {destinations.map((d) => (
          <span key={d} className="crm-chip c-up inline-flex items-center gap-1">
            {d}
            <button
              type="button"
              className="font-bold leading-none opacity-70"
              aria-label={`Remove ${d}`}
              onClick={() => onChange(destinations.filter((x) => x !== d))}
            >
              ×
            </button>
          </span>
        ))}
        <input
          type="text"
          value={draft}
          placeholder="Add a destination…"
          className="min-w-[120px] flex-1 border-0 bg-transparent text-sm outline-none"
          list="crm-invite-dest-suggestions"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add(draft);
            }
          }}
          onBlur={() => {
            if (draft.trim()) add(draft);
          }}
        />
        <datalist id="crm-invite-dest-suggestions">
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>
      <p className="crm-muted m-0 text-xs">Leads for these destinations can be assigned to them.</p>
    </div>
  );
}

export default function CrmInviteUserDrawer({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated?: () => void;
}) {
  const [teams, setTeams] = useState<CrmTeamRecord[]>([]);
  const [buddyAgents, setBuddyAgents] = useState<CrmAgentOption[]>([]);
  const [destSuggestions, setDestSuggestions] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [inviteSent, setInviteSent] = useState<{
    email: string;
    loginUrl: string;
    sent: boolean;
    username: string;
  } | null>(null);

  const [displayName, setDisplayName] = useState("");
  const [workEmail, setWorkEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [username, setUsername] = useState("");
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [password, setPassword] = useState("");
  const [crmRole, setCrmRole] = useState<CrmRole>("travel_expert");
  const [teamId, setTeamId] = useState<string>("");
  const [employmentType, setEmploymentType] = useState<"full_time" | "part_time">("full_time");

  const [destinations, setDestinations] = useState<string[]>([]);
  const [languages, setLanguages] = useState<string[]>(["en", "hi"]);
  const [maxLeads, setMaxLeads] = useState(25);
  const [rampUp, setRampUp] = useState(true);

  const [startsOn, setStartsOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [shiftId, setShiftId] = useState("morning");
  const [weeklyOff, setWeeklyOff] = useState("sunday");
  const [backupAgentId, setBackupAgentId] = useState("");

  const needsAgentProfile = crmRole === "travel_expert" || crmRole === "lqe";

  useEffect(() => {
    if (!open) {
      setInviteSent(null);
      setError("");
      return;
    }
    fetchCrmTeams()
      .then(setTeams)
      .catch(() => setTeams([]));
    fetchCrmAgents()
      .then((list) => setBuddyAgents(list.filter((a) => a.isActive)))
      .catch(() => setBuddyAgents([]));
    fetchAdminCatalog()
      .then((cat) => {
        const labels = cat.places.map((p) => p.inquiryName || p.title || p.slug).filter(Boolean);
        setDestSuggestions([...new Set(labels)].slice(0, 80));
      })
      .catch(() => setDestSuggestions([]));
  }, [open]);

  useEffect(() => {
    if (!usernameTouched && workEmail.includes("@")) {
      setUsername(usernameFromEmail(workEmail));
    }
  }, [workEmail, usernameTouched]);

  useEffect(() => {
    setMaxLeads(defaultCapacityForRole(crmRole));
  }, [crmRole]);

  const shift = SHIFT_PRESETS.find((s) => s.id === shiftId) ?? SHIFT_PRESETS[0];
  const teamName = teams.find((t) => t.id === teamId)?.name ?? "Default team";
  const buddyName = buddyAgents.find((a) => a.id === backupAgentId)?.displayName;

  const effectiveMax = rampUp && needsAgentProfile ? Math.min(10, maxLeads) : maxLeads;

  const impactLines = useMemo(() => {
    const lines: string[] = [
      `${displayName.trim() || "They"} can sign in at /admin/login with the username and password you set.`,
    ];
    if (needsAgentProfile) {
      const destText =
        destinations.length > 0 ? destinations.join(", ") : "matching destinations";
      lines.push(
        `From ${startsOn || "their start date"}, up to ${effectiveMax} open leads at a time · ${destText}.`,
      );
      if (rampUp && maxLeads > 10) {
        lines.push(`Ramp-up: 10 leads at a time for the first 2 weeks, then ${maxLeads}.`);
      }
      if (buddyName) {
        lines.push(`${buddyName} is set as buddy for cover when they are away.`);
      }
    }
    lines.push(`CRM role: ${crmRoleLabel(crmRole)} · Team: ${teamName}.`);
    return lines;
  }, [
    displayName,
    needsAgentProfile,
    destinations,
    startsOn,
    effectiveMax,
    rampUp,
    maxLeads,
    buddyName,
    crmRole,
    teamName,
  ]);

  const formValid =
    validateRequired(displayName) === null &&
    validateEmail(workEmail) === null &&
    validateRequired(username) === null &&
    password.length >= 8 &&
    (!mobile.trim() || validatePhone(mobile) === null);

  function toggleLanguage(id: string) {
    setLanguages((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function resetForm() {
    setDisplayName("");
    setWorkEmail("");
    setMobile("");
    setUsername("");
    setPassword("");
    setCrmRole("travel_expert");
    setTeamId("");
    setDestinations([]);
    setLanguages(["en", "hi"]);
    setMaxLeads(25);
    setRampUp(true);
    setStartsOn(new Date().toISOString().slice(0, 10));
    setShiftId("morning");
    setWeeklyOff("sunday");
    setBackupAgentId("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!formValid) {
      setError("Fill required fields; password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const adminCrmRole: AdminCrmRole = crmRole;
      const { user, invite } = await createAdminUserRecord({
        username: username.trim(),
        password,
        displayName: displayName.trim(),
        rolePreset: crmRole === "admin" ? undefined : "crm_agent",
        isSuperAdmin: crmRole === "admin",
        crmRole: adminCrmRole,
        teamId: teamId || null,
        employmentType,
        workEmail: workEmail.trim(),
        sendInviteEmail: true,
      });

      if (needsAgentProfile) {
        const agentLevel = buildAgentMeta({
          starts_on: startsOn,
          weekly_off: weeklyOff,
          ...(rampUp && maxLeads > 10 ? { ramp_full: String(maxLeads) } : {}),
          ...(mobile.trim() ? { mobile: mobile.replace(/\D/g, "") } : {}),
        });
        await patchCrmAgentSettings(user.username, {
          maxActiveLeads: effectiveMax,
          autoAssignEnabled: true,
          allowedDestinations: destinations,
          locale: languages.join(","),
          timezone: "Asia/Kolkata",
          shiftStart: shift.start,
          shiftEnd: shift.end,
          agentLevel,
          backupAgentId: backupAgentId || "",
        });
      }

      setInviteSent({
        email: workEmail.trim(),
        loginUrl: invite?.loginUrl ?? `${window.location.origin}/admin/login`,
        sent: Boolean(invite?.sent),
        username: user.username,
      });
      resetForm();
      onCreated?.();
      setBusy(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not invite user.");
      setBusy(false);
    }
  }

  return (
    <CrmDrawer
      open={open}
      title="Invite a team member"
      description="Takes about a minute. Everything can be changed later."
      onClose={onClose}
      widthClass="max-w-[600px]"
    >
      {inviteSent ? (
        <div className="flex flex-col gap-4">
          <p className="m-0 text-sm font-semibold text-[var(--crm-success)]">Team member created</p>
          <p className="crm-muted m-0 text-sm">
            Username <strong className="text-[var(--crm-ink)]">{inviteSent.username}</strong>
            {inviteSent.sent ? (
              <>
                {" "}
                — invite email sent to <strong className="text-[var(--crm-ink)]">{inviteSent.email}</strong>.
              </>
            ) : (
              <>
                {" "}
                — email was not sent (set <code className="text-xs">RESEND_API_KEY</code> on the API). Share the
                login link below.
              </>
            )}
          </p>
          <p className="m-0 break-all rounded-xl border border-[var(--crm-line)] bg-[var(--crm-soft)] px-3 py-2 text-sm">
            {inviteSent.loginUrl}
          </p>
          <button type="button" className="crm-btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      ) : (
      <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
        {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}

        <section className="flex flex-col gap-3">
          <h3 className="m-0 text-sm font-semibold text-[var(--crm-ink)]">1 · Who are you inviting?</h3>
          <CrmField label="Full name" name="displayName" required value={displayName} validate={validateRequired}>
            {(field) => (
              <CrmInput
                {...field}
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            )}
          </CrmField>
          <div className="grid gap-3 sm:grid-cols-2">
            <CrmField label="Work email" name="workEmail" required value={workEmail} validate={validateEmail}>
              {(field) => (
                <CrmInput
                  {...field}
                  required
                  type="email"
                  value={workEmail}
                  onChange={(e) => setWorkEmail(e.target.value)}
                />
              )}
            </CrmField>
            <CrmField label="Mobile (optional)" name="mobile" value={mobile} validate={(v) => (v.trim() ? validatePhone(v) : null)}>
              {(field) => (
                <CrmInput
                  {...field}
                  type="tel"
                  placeholder="+91 …"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                />
              )}
            </CrmField>
          </div>
          <p className="crm-muted m-0 text-xs">
            Invite reference email; sign-in uses username + password below. Mobile is stored on their agent profile
            for WhatsApp alerts.
          </p>
          <CrmField label="Login username" name="username" required value={username} validate={validateRequired}>
            {(field) => (
              <CrmInput
                {...field}
                required
                autoComplete="off"
                value={username}
                onChange={(e) => {
                  setUsernameTouched(true);
                  setUsername(e.target.value);
                }}
              />
            )}
          </CrmField>
          <CrmField label="Temporary password" name="password" required value={password}>
            {(field) => (
              <CrmInput
                {...field}
                required
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </CrmField>
        </section>

        <section className="flex flex-col gap-3">
          <h3 className="m-0 text-sm font-semibold text-[var(--crm-ink)]">2 · What will they do?</h3>
          <div className="flex flex-col gap-2">
            {CRM_ROLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className="flex w-full items-start gap-3 rounded-xl border-[1.5px] border-[var(--crm-line-strong)] px-4 py-3 text-left transition-colors"
                style={
                  crmRole === opt.id
                    ? { borderColor: "var(--crm-ocean)", background: "var(--crm-soft)" }
                    : undefined
                }
                aria-pressed={crmRole === opt.id}
                onClick={() => setCrmRole(opt.id)}
              >
                <span
                  className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-[var(--crm-ocean)]"
                  aria-hidden
                >
                  {crmRole === opt.id ? (
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--crm-ocean)]" />
                  ) : null}
                </span>
                <span>
                  <span className="block text-sm font-semibold text-[var(--crm-ink)]">
                    {crmRoleLabel(opt.id)}
                  </span>
                  <span className="crm-muted mt-0.5 block text-xs">{opt.hint}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h3 className="m-0 text-sm font-semibold text-[var(--crm-ink)]">3 · Their work</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium text-[var(--crm-ink)]">
              Team
              <CrmSelect className="mt-1.5" value={teamId} onChange={(e) => setTeamId(e.target.value)}>
                <option value="">Default team</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </CrmSelect>
            </label>
            <label className="text-sm font-medium text-[var(--crm-ink)]">
              Employment
              <CrmSelect
                className="mt-1.5"
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value as "full_time" | "part_time")}
              >
                <option value="full_time">Full-time</option>
                <option value="part_time">Part-time</option>
              </CrmSelect>
            </label>
          </div>

          {needsAgentProfile ? (
            <>
              <DestinationTags
                destinations={destinations}
                suggestions={destSuggestions}
                onChange={setDestinations}
              />
              <fieldset className="m-0 border-0 p-0">
                <legend className="mb-2 text-sm font-medium text-[var(--crm-ink)]">
                  Languages they speak with travellers
                </legend>
                <div className="flex flex-wrap gap-2">
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      className="crm-opt-pill"
                      aria-pressed={languages.includes(lang.id)}
                      onClick={() => toggleLanguage(lang.id)}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium text-[var(--crm-ink)]">
                  Open leads at a time
                  <CrmInput
                    className="mt-1.5"
                    type="number"
                    min={1}
                    max={80}
                    value={String(maxLeads)}
                    onChange={(e) => setMaxLeads(Math.max(1, Number(e.target.value) || 25))}
                  />
                </label>
                <label className="flex cursor-pointer items-center gap-3 pt-6 text-sm text-[var(--crm-ink)]">
                  <input
                    type="checkbox"
                    className="h-[18px] w-[18px] accent-[var(--crm-ocean)]"
                    checked={rampUp}
                    onChange={(e) => setRampUp(e.target.checked)}
                  />
                  <span>
                    <strong>Ramp-up</strong>
                    <span className="crm-muted block text-xs">10 leads for the first 2 weeks</span>
                  </span>
                </label>
              </div>
            </>
          ) : (
            <p className="crm-muted m-0 text-sm">
              Assignment destinations and capacity apply to Travel Experts and LQE roles.
            </p>
          )}
        </section>

        {needsAgentProfile ? (
          <section className="flex flex-col gap-3">
            <h3 className="m-0 text-sm font-semibold text-[var(--crm-ink)]">4 · When they work</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-sm font-medium text-[var(--crm-ink)]">
                Starts on
                <CrmInput
                  className="mt-1.5"
                  type="date"
                  value={startsOn}
                  onChange={(e) => setStartsOn(e.target.value)}
                />
              </label>
              <label className="text-sm font-medium text-[var(--crm-ink)]">
                Shift
                <CrmSelect className="mt-1.5" value={shiftId} onChange={(e) => setShiftId(e.target.value)}>
                  {SHIFT_PRESETS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </CrmSelect>
              </label>
              <label className="text-sm font-medium text-[var(--crm-ink)]">
                Weekly off
                <CrmSelect className="mt-1.5" value={weeklyOff} onChange={(e) => setWeeklyOff(e.target.value)}>
                  {WEEKLY_OFF_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </CrmSelect>
              </label>
            </div>
            <label className="text-sm font-medium text-[var(--crm-ink)]">
              Buddy (cover when away)
              <CrmSelect
                className="mt-1.5"
                value={backupAgentId}
                onChange={(e) => setBackupAgentId(e.target.value)}
              >
                <option value="">None</option>
                {buddyAgents.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.displayName}
                  </option>
                ))}
              </CrmSelect>
            </label>
          </section>
        ) : null}

        <div className="rounded-xl border border-[var(--crm-line)] bg-[var(--crm-soft)] p-3 text-xs text-[var(--crm-ink-muted)]">
          <p className="m-0 font-semibold uppercase tracking-wide text-[var(--crm-ink)]">
            What happens when you send
          </p>
          <ul className="mt-2 mb-0 list-disc space-y-1.5 pl-4">
            {impactLines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>

        <div className="flex gap-2 border-t border-[var(--crm-line)] pt-4">
          <button type="button" className="crm-btn-quiet flex-1" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="submit"
            className="crm-btn-primary flex flex-1 items-center justify-center gap-2"
            disabled={busy || !formValid}
          >
            {busy ? (
              <>
                <CrmSpinner size="sm" className="inline border-[var(--crm-on-action)] border-t-transparent" />
                Sending…
              </>
            ) : (
              "Send invite"
            )}
          </button>
        </div>
      </form>
      )}
    </CrmDrawer>
  );
}