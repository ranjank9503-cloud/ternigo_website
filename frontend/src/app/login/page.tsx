"use client";

import AuthFormShell from "@/components/auth/AuthFormShell";
import { loginTraveler } from "@/lib/authApi";
import { setUserToken } from "@/lib/travelerAuth";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

const inputClass =
  "mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none ring-coral/30 focus:border-coral focus:ring-2";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/account";

  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const { token } = await loginTraveler({
        login: login.trim(),
        password,
      });
      setUserToken(token);
      router.replace(next.startsWith("/") ? next : "/account");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthFormShell
      title="Welcome back"
      description="Sign in with your email or mobile number."
      footerLink={{ href: "/signup", label: "New to Ternigo? Create an account" }}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <label className="block text-sm font-medium text-slate-700">
          Email or mobile
          <input
            type="text"
            autoComplete="username"
            placeholder="you@email.com or mobile number"
            value={login}
            onChange={(e) => setLogin(e.target.value)}
            className={inputClass}
            required
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Password
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
            required
          />
        </label>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-coral py-3 text-sm font-semibold text-white shadow-lg shadow-coral/20 hover:bg-coral-hover disabled:opacity-60"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </AuthFormShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-arctic" />}>
      <LoginForm />
    </Suspense>
  );
}
