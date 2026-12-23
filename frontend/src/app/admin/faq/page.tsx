"use client";

import AdminShell from "@/components/admin/AdminShell";
import FaqEditor from "@/components/admin/FaqEditor";
import {
  fetchAdminFaq,
  saveAdminFaq,
  type AdminFaqItem,
} from "@/lib/adminApi";
import Link from "next/link";
import { useEffect, useState } from "react";

export default function AdminFaqPage() {
  const [items, setItems] = useState<AdminFaqItem[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchAdminFaq()
      .then((data) => setItems(data.items))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load FAQs."));
  }, []);

  return (
    <AdminShell>
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-ocean">FAQ</h2>
            <p className="mt-1 text-slate-600">
              Question-and-answer entries shown on the public{" "}
              <Link href="/faq" className="font-medium text-sky-800 hover:underline" target="_blank">
                FAQ page
              </Link>
              .
            </p>
          </div>
        </div>

        {error ? <p className="mt-4 text-sm text-red-600">{error}</p> : null}

        {items === null ? (
          <p className="mt-8 text-sm text-slate-500">Loading…</p>
        ) : (
          <FaqEditor
            initialItems={items}
            onSave={async (next) => {
              const saved = await saveAdminFaq(next);
              setItems(saved.items);
            }}
          />
        )}
      </div>
    </AdminShell>
  );
}