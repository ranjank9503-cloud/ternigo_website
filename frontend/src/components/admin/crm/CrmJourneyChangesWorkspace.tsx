"use client";

import {
  createJourneyChangeRequest,
  fetchJourneyChangeRequests,
  fetchJourneyChangesFeed,
  patchJourneyChangeRequest,
  type JourneyChangeRequest,
  type JourneyHubFeedItem,
} from "@/lib/adminCrmApi";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const KINDS = [
  { value: "date_change", label: "Date change" },
  { value: "cancellation", label: "Cancellation" },
  { value: "upgrade", label: "Upgrade" },
  { value: "other", label: "Other" },
];

export default function CrmJourneyChangesWorkspace({
  journeyId,
  dealId,
}: {
  journeyId: string;
  dealId: string | null;
}) {
  const [formal, setFormal] = useState<JourneyChangeRequest[]>([]);
  const [feed, setFeed] = useState<JourneyHubFeedItem[]>([]);
  const [kind, setKind] = useState("date_change");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(() => {
    Promise.all([
      fetchJourneyChangeRequests(journeyId),
      fetchJourneyChangesFeed(journeyId),
    ])
      .then(([changes, items]) => {
        setFormal(changes);
        setFeed(items);
        setError("");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load."));
  }, [journeyId]);

  useEffect(() => {
    load();
  }, [load]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    try {
      await createJourneyChangeRequest(journeyId, { kind, title, body });
      setTitle("");
      setBody("");
      setMessage("Change request logged.");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed.");
    }
  }

  async function setStatus(changeId: string, status: string) {
    try {
      await patchJourneyChangeRequest(changeId, { status });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link
          href={`/admin/crm/journeys/${journeyId}`}
          className="text-sm font-semibold text-[var(--crm-accent)]"
        >
          ← Journey hub
        </Link>
        <h1 className="font-display m-0 mt-1 text-2xl font-bold">Changes & cancellation</h1>
        <p className="crm-muted m-0 text-sm">L8 · FM4 amendment log + quote/deal timeline.</p>
      </div>

      {dealId ? (
        <Link
          href={`/admin/crm/quotes/${dealId}/revise`}
          className="crm-btn-quiet w-fit text-sm"
        >
          Open quote revision →
        </Link>
      ) : null}

      {error ? <p className="text-sm text-[var(--crm-danger)]">{error}</p> : null}
      {message ? <p className="text-sm text-[var(--crm-accent)]">{message}</p> : null}

      <form onSubmit={onCreate} className="crm-card grid gap-3 p-5 sm:grid-cols-2">
        <label className="text-sm font-semibold sm:col-span-2">
          New change request
        </label>
        <label className="text-sm font-semibold">
          Kind
          <select className="crm-input mt-1 w-full" value={kind} onChange={(e) => setKind(e.target.value)}>
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          Title
          <input
            className="crm-input mt-1 w-full"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Short label"
          />
        </label>
        <label className="text-sm font-semibold sm:col-span-2">
          Details
          <textarea
            className="crm-input mt-1 min-h-[80px] w-full"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </label>
        <button type="submit" className="crm-btn-primary w-fit text-sm sm:col-span-2">
          Log change
        </button>
      </form>

      <section className="crm-card overflow-hidden">
        <h2 className="font-display m-0 border-b border-[var(--crm-line)] px-5 py-4 text-lg font-bold">
          Formal requests
        </h2>
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="crm-muted border-b border-[var(--crm-line)]">
              <th className="px-5 py-2 font-semibold">Title</th>
              <th className="px-3 py-2 font-semibold">Kind</th>
              <th className="px-3 py-2 font-semibold">Status</th>
              <th className="px-3 py-2 font-semibold" />
            </tr>
          </thead>
          <tbody>
            {formal.map((c) => (
              <tr key={c.id} className="border-b border-[var(--crm-line)] last:border-0">
                <td className="px-5 py-3 font-semibold">{c.title}</td>
                <td className="px-3 py-3">{c.kind}</td>
                <td className="px-3 py-3">{c.status}</td>
                <td className="px-3 py-3 text-right">
                  {c.status === "open" ? (
                    <button
                      type="button"
                      className="text-xs font-semibold text-[var(--crm-accent)]"
                      onClick={() => setStatus(c.id, "in_review")}
                    >
                      Start review
                    </button>
                  ) : c.status === "in_review" ? (
                    <button
                      type="button"
                      className="text-xs font-semibold text-[var(--crm-accent)]"
                      onClick={() => setStatus(c.id, "approved")}
                    >
                      Approve
                    </button>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="crm-card p-5">
        <h2 className="font-display m-0 text-lg font-bold">Timeline</h2>
        <ul className="m-0 mt-3 list-none divide-y divide-[var(--crm-line)] p-0">
          {feed.map((row) => (
            <li key={row.id} className="py-2 text-sm">
              <b>{row.title}</b>
              <p className="crm-muted m-0">{row.body}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}