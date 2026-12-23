"use client";

import CrmPage from "@/components/admin/crm/CrmPage";
import {
  fetchCrmMessageTemplates,
  saveCrmMessageTemplate,
  type CrmMessageTemplate,
} from "@/lib/adminCrmApi";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function CrmMessageTemplatesPage() {
  const [templates, setTemplates] = useState<CrmMessageTemplate[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busyCode, setBusyCode] = useState("");

  useEffect(() => {
    fetchCrmMessageTemplates()
      .then(setTemplates)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, []);

  async function saveRow(row: CrmMessageTemplate) {
    setBusyCode(row.code);
    setError("");
    setMessage("");
    try {
      const saved = await saveCrmMessageTemplate(row.code, {
        body: row.body,
        whatsappApproved: row.whatsappApproved,
      });
      setTemplates((prev) => prev.map((t) => (t.code === saved.code ? saved : t)));
      setMessage(`Saved ${row.code}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusyCode("");
    }
  }

  return (
    <CrmPage
      title="Message templates (AU4)"
      description="WhatsApp / email copy for intake automations. Unapproved WhatsApp templates log to timeline only until approved."
    >
      <p className="mb-4 flex flex-wrap gap-4 text-sm">
        <Link href="/admin/crm/settings/automations" className="font-semibold text-[var(--crm-accent)]">
          Automations
        </Link>
        <Link href="/admin/crm/settings/scoring" className="font-semibold text-[var(--crm-accent)]">
          Lead scoring
        </Link>
      </p>

      {error ? <p className="mb-3 text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {message ? <p className="mb-3 text-sm text-[var(--crm-accent)]">{message}</p> : null}

      <div className="space-y-6">
        {templates.map((row) => (
          <form
            key={row.code}
            className="crm-card space-y-3 p-6"
            onSubmit={(e) => {
              e.preventDefault();
              saveRow(row);
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">
                {row.name}{" "}
                <span className="font-mono text-xs text-[var(--crm-ink-muted)]">({row.code})</span>
              </h2>
              <span className="text-xs uppercase text-[var(--crm-ink-muted)]">{row.channel}</span>
            </div>
            <textarea
              className="crm-input min-h-[100px] w-full font-mono text-sm"
              value={row.body}
              onChange={(e) =>
                setTemplates((prev) =>
                  prev.map((t) => (t.code === row.code ? { ...t, body: e.target.value } : t)),
                )
              }
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={row.whatsappApproved}
                onChange={(e) =>
                  setTemplates((prev) =>
                    prev.map((t) =>
                      t.code === row.code ? { ...t, whatsappApproved: e.target.checked } : t,
                    ),
                  )
                }
              />
              WhatsApp template approved (enables API send when configured)
            </label>
            <button
              type="submit"
              className="crm-btn-primary text-sm"
              disabled={busyCode === row.code}
            >
              Save
            </button>
          </form>
        ))}
      </div>
    </CrmPage>
  );
}