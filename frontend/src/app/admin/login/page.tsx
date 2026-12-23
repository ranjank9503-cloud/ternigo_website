"use client";

import { setAdminToken } from "@/lib/adminAuth";
import { fetchAdminMe } from "@/lib/adminApi";
import type { AdminSessionProfile } from "@/lib/adminPermissions";
import { setAdminSession } from "@/lib/adminSession";
import { API_BASE } from "@/lib/api";
import TernigoLogo from "@/components/brand/TernigoLogo";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch(`${API_BASE}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(typeof data.error === "string" ? data.error : "Invalid credentials.");
      }
      if (typeof data.token !== "string") {
        throw new Error("Sign in failed.");
      }
      setAdminToken(data.token);
      if (data.admin && typeof data.admin === "object") {
        setAdminSession(data.admin as AdminSessionProfile);
      } else {
        const me = await fetchAdminMe();
        setAdminSession(me);
      }
      router.replace("/admin");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-ocean px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-xl">
        <TernigoLogo variant="full" href="" wrapperClassName="mb-4" />
        <h1 className="text-2xl font-bold text-ocean">Admin sign in</h1>
        <p className="mt-2 text-sm text-slate-600">Username and password for the Ternigo admin team.</p>

        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Username</span>
            <input
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none ring-sky-blue focus:ring-2"
              required
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Password</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none ring-sky-blue focus:ring-2"
              required
            />
          </label>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-coral py-2.5 text-sm font-semibold text-white hover:bg-coral-hover disabled:opacity-60"
          >
            {loading ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          <Link href="/" className="text-sky-blue hover:underline">Back to website</Link>
        </p>
      </div>
    </div>
  );
}
