"use client";

import AdminShell from "@/components/admin/AdminShell";
import PageSeoEditor from "@/components/admin/PageSeoEditor";
import { fetchAdminPageSeo, saveAdminPageSeo, type AdminPageSeoEntry } from "@/lib/adminApi";
import { useEffect, useState } from "react";

export default function AdminSeoPage() {
  const [pages, setPages] = useState<AdminPageSeoEntry[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchAdminPageSeo()
      .then((data) => setPages(data.pages))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load SEO settings."));
  }, []);

  return (
    <AdminShell>
      <div className="mx-auto max-w-3xl">
        <h2 className="text-2xl font-bold text-ocean">Page SEO</h2>
        <p className="mt-1 text-slate-600">
          Set meta title and meta description for each public page.
          Descriptions support rich text; search engines receive plain-text snippets.
        </p>

        {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}

        {pages === null ? (
          <p className="mt-8 text-sm text-slate-500">Loading…</p>
        ) : (
          <PageSeoEditor
            pages={pages}
            onSave={async (overrides) => {
              const saved = await saveAdminPageSeo(overrides);
              setPages(saved.pages);
            }}
          />
        )}
      </div>
    </AdminShell>
  );
}