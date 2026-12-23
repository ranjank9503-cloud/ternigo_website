"use client";

import {
  fetchCrmOpsPolicies,
  saveCrmOpsPolicies,
  type CrmOpsPolicies,
} from "@/lib/adminCrmApi";
import { useEffect, useState } from "react";

export default function CrmPoliciesSettingsPanel() {
  const [policies, setPolicies] = useState<CrmOpsPolicies | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchCrmOpsPolicies()
      .then(setPolicies)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    if (!policies) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      setPolicies(await saveCrmOpsPolicies(policies));
      setMessage("Policies saved · AU9 offsets and automations read this config.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!policies) return <p className="crm-muted text-sm">{error || "Loading…"}</p>;

  const ps = policies.paymentSchedule;

  return (
    <form onSubmit={onSave} className="flex flex-col gap-5">
      <p className="crm-muted m-0 text-sm">{policies.versionNote}</p>

      <section className="crm-card space-y-3 p-6">
        <h2 className="font-display m-0 text-lg font-bold">Payment schedule · D/AU9</h2>
        <PolicyRow
          label="Deposit at acceptance (%)"
          value={ps.depositPct}
          onChange={(depositPct) =>
            setPolicies({
              ...policies,
              paymentSchedule: { ...ps, depositPct: Number(depositPct) || 0 },
            })
          }
        />
        <PolicyRow
          label="Balance due (days before departure)"
          value={ps.balanceDueDaysBeforeDeparture}
          onChange={(balanceDueDaysBeforeDeparture) =>
            setPolicies({
              ...policies,
              paymentSchedule: {
                ...ps,
                balanceDueDaysBeforeDeparture: Number(balanceDueDaysBeforeDeparture) || 0,
              },
            })
          }
        />
        <PolicyRow
          label="Installment T-n offsets (comma days)"
          value={ps.installmentOffsetsDays.join(", ")}
          onChange={(raw) => {
            const installmentOffsetsDays = String(raw)
              .split(",")
              .map((s) => Number(s.trim()))
              .filter((n) => Number.isFinite(n));
            setPolicies({
              ...policies,
              paymentSchedule: { ...ps, installmentOffsetsDays },
            });
          }}
        />
        <PolicyRow
          label="Bank transfer verify (hours)"
          value={ps.bankVerifyHours}
          onChange={(bankVerifyHours) =>
            setPolicies({
              ...policies,
              paymentSchedule: { ...ps, bankVerifyHours: Number(bankVerifyHours) || 0 },
            })
          }
        />
      </section>

      <section className="crm-card space-y-3 p-6">
        <h2 className="font-display m-0 text-lg font-bold">Approval limits · C4 / H</h2>
        <PolicyRow
          label="Min margin without approval (%)"
          value={policies.approvalLimits.minMarginWithoutApprovalPct}
          onChange={(minMarginWithoutApprovalPct) =>
            setPolicies({
              ...policies,
              approvalLimits: {
                ...policies.approvalLimits,
                minMarginWithoutApprovalPct: Number(minMarginWithoutApprovalPct) || 0,
              },
            })
          }
        />
        <PolicyRow
          label="Max TE discount (%)"
          value={policies.approvalLimits.maxDiscountPctTe}
          onChange={(maxDiscountPctTe) =>
            setPolicies({
              ...policies,
              approvalLimits: {
                ...policies.approvalLimits,
                maxDiscountPctTe: Number(maxDiscountPctTe) || 0,
              },
            })
          }
        />
      </section>

      <section className="crm-card overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--crm-line)] px-6 py-4">
          <h2 className="font-display m-0 text-lg font-bold">Cancellation tiers · H2</h2>
          <button
            type="button"
            className="text-sm font-semibold text-[var(--crm-accent)]"
            onClick={() =>
              setPolicies({
                ...policies,
                cancellationTiers: [
                  ...policies.cancellationTiers,
                  { minDaysBefore: 7, feePct: 75, creditPct: 25, creditBonusPct: 0 },
                ],
              })
            }
          >
            + Add tier
          </button>
        </div>
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="crm-muted border-b border-[var(--crm-line)] text-left text-xs">
              <th className="px-6 py-2">Min days before</th>
              <th className="px-4 py-2">Fee %</th>
              <th className="px-4 py-2">Credit %</th>
              <th className="px-4 py-2">Credit bonus %</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {policies.cancellationTiers.map((tier, i) => (
              <tr key={i} className="border-b border-[var(--crm-line)] last:border-0">
                <td className="px-6 py-2">
                  <input
                    type="number"
                    className="crm-input w-20 text-sm"
                    value={tier.minDaysBefore}
                    onChange={(e) => {
                      const cancellationTiers = policies.cancellationTiers.map((t, idx) =>
                        idx === i ? { ...t, minDaysBefore: Number(e.target.value) || 0 } : t,
                      );
                      setPolicies({ ...policies, cancellationTiers });
                    }}
                  />
                  <span className="crm-muted ml-1 text-xs">+</span>
                </td>
                <td className="px-4 py-2">
                  <input
                    type="number"
                    className="crm-input w-16 text-sm"
                    value={tier.feePct}
                    onChange={(e) => {
                      const cancellationTiers = policies.cancellationTiers.map((t, idx) =>
                        idx === i ? { ...t, feePct: Number(e.target.value) || 0 } : t,
                      );
                      setPolicies({ ...policies, cancellationTiers });
                    }}
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    type="number"
                    className="crm-input w-16 text-sm"
                    value={tier.creditPct}
                    onChange={(e) => {
                      const cancellationTiers = policies.cancellationTiers.map((t, idx) =>
                        idx === i ? { ...t, creditPct: Number(e.target.value) || 0 } : t,
                      );
                      setPolicies({ ...policies, cancellationTiers });
                    }}
                  />
                </td>
                <td className="px-4 py-2">
                  <input
                    type="number"
                    className="crm-input w-16 text-sm"
                    value={tier.creditBonusPct}
                    onChange={(e) => {
                      const cancellationTiers = policies.cancellationTiers.map((t, idx) =>
                        idx === i ? { ...t, creditBonusPct: Number(e.target.value) || 0 } : t,
                      );
                      setPolicies({ ...policies, cancellationTiers });
                    }}
                  />
                </td>
                <td className="px-4 py-2">
                  <button
                    type="button"
                    className="crm-muted text-xs font-semibold"
                    disabled={policies.cancellationTiers.length <= 1}
                    onClick={() =>
                      setPolicies({
                        ...policies,
                        cancellationTiers: policies.cancellationTiers.filter((_, idx) => idx !== i),
                      })
                    }
                  >
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="crm-muted m-0 px-6 py-3 text-xs">
          Tiers are evaluated highest <code>minDaysBefore</code> first. Changes are audited on save.
        </p>
      </section>

      <section className="crm-card space-y-3 p-6">
        <h2 className="font-display m-0 text-lg font-bold">Reviews & referrals · G</h2>
        <PolicyRow
          label="Public review min NPS"
          value={policies.reviewsReferrals.publicReviewMinNps}
          onChange={(publicReviewMinNps) =>
            setPolicies({
              ...policies,
              reviewsReferrals: {
                ...policies.reviewsReferrals,
                publicReviewMinNps: Number(publicReviewMinNps) || 0,
              },
            })
          }
        />
        <PolicyRow
          label="Referral credit (INR)"
          value={policies.reviewsReferrals.referralCreditInr}
          onChange={(referralCreditInr) =>
            setPolicies({
              ...policies,
              reviewsReferrals: {
                ...policies.reviewsReferrals,
                referralCreditInr: Number(referralCreditInr) || 0,
              },
            })
          }
        />
      </section>

      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {message ? <p className="text-sm text-[var(--crm-accent)]">{message}</p> : null}
      <button type="submit" className="crm-btn-primary w-fit text-sm" disabled={busy}>
        Save changes
      </button>
    </form>
  );
}

function PolicyRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--crm-line)] py-2 text-sm last:border-0">
      <span className="crm-muted">{label}</span>
      <input
        className="crm-input w-32 text-right text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}