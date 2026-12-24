"use client";

import { fetchCurrentTraveler, patchTravellerContactDetails } from "@/lib/authApi";
import { useEffect, useState } from "react";

export default function PortalTravellerDetailsForm() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetchCurrentTraveler()
      .then((user) => {
        if (!user) {
          setError("Sign in to update your details.");
          return;
        }
        setFullName(user.fullName ?? "");
        setEmail(user.email ?? "");
        setPhone(user.phone ?? user.username ?? "");
      })
      .catch(() => setError("Sign in to update your details."))
      .finally(() => setLoading(false));
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await patchTravellerContactDetails({ fullName, email, phone });
      setMessage("Saved. We use this for trip messages and documents.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <p className="text-slate-500">Loading…</p>;

  return (
    <form
      onSubmit={(e) => void onSubmit(e)}
      className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
    >
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {message ? <p className="text-sm text-teal">{message}</p> : null}

      <label className="text-sm font-semibold text-slate-800">
        Full name
        <input
          type="text"
          required
          minLength={2}
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-3 text-base"
          autoComplete="name"
        />
      </label>

      <label className="text-sm font-semibold text-slate-800">
        Mobile
        <input
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-3 text-base"
          placeholder="10-digit mobile"
        />
      </label>

      <label className="text-sm font-semibold text-slate-800">
        Email
        <input
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-3 text-base"
        />
      </label>

      <button
        type="submit"
        disabled={busy}
        className="rounded-full bg-ocean px-5 py-3 text-sm font-semibold text-white hover:bg-ocean/90 disabled:opacity-60"
      >
        {busy ? "Saving…" : "Save details"}
      </button>
    </form>
  );
}