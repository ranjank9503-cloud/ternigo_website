"use client";

import AuthFormShell from "@/components/auth/AuthFormShell";
import { signupTraveler } from "@/lib/authApi";
import {
  SIGNUP_LIMITS,
  type SignupField,
  validateSignupField,
  validateSignupForm,
} from "@/lib/signupValidation";
import { setUserToken } from "@/lib/travelerAuth";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

function fieldClass(hasError: boolean) {
  return `mt-1 w-full rounded-xl border px-3 py-2.5 text-sm outline-none ring-coral/30 focus:ring-2 ${
    hasError ? "border-red-400 focus:border-red-500" : "border-slate-200 focus:border-coral"
  }`;
}

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/account";

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<SignupField, string>>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  function touchField(field: SignupField) {
    const message = validateSignupField(field, { fullName, email, phone, password, referralCode });
    setFieldErrors((prev) => ({ ...prev, [field]: message ?? undefined }));
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const check = validateSignupForm({ fullName, email, phone, password, referralCode });
    if (!check.ok) {
      setFieldErrors(check.fieldErrors);
      return;
    }

    setLoading(true);
    try {
      const payload = check.normalized!;
      const { token } = await signupTraveler(payload);
      setUserToken(token);
      router.replace(next.startsWith("/") ? next : "/account");
    } catch (err) {
      const apiErr = err as Error & { fieldErrors?: Partial<Record<SignupField, string>> };
      if (apiErr.fieldErrors) {
        setFieldErrors(apiErr.fieldErrors);
      }
      setError(err instanceof Error ? err.message : "Sign up failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthFormShell
      title="Create your account"
      description="Save trips, track bookings, and plan faster with your Ternigo profile."
      footerLink={{ href: "/login", label: "Already have an account? Sign in" }}
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div>
          <label className="block text-sm font-medium text-slate-700" htmlFor="signup-name">
            Full name
          </label>
          <input
            id="signup-name"
            type="text"
            autoComplete="name"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (fieldErrors.fullName) touchField("fullName");
            }}
            onBlur={() => touchField("fullName")}
            className={fieldClass(Boolean(fieldErrors.fullName))}
            minLength={SIGNUP_LIMITS.fullNameMin}
            maxLength={SIGNUP_LIMITS.fullNameMax}
            title="Letters and spaces only, 2–50 characters"
            required
          />
          <p className="mt-1 text-xs text-slate-500">
            As on government ID — letters and spaces, 2–50 characters.
          </p>
          {fieldErrors.fullName ? (
            <p className="mt-1 text-xs text-red-600" role="alert">{fieldErrors.fullName}</p>
          ) : null}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700" htmlFor="signup-email">
            Email
          </label>
          <input
            id="signup-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) touchField("email");
            }}
            onBlur={() => touchField("email")}
            className={fieldClass(Boolean(fieldErrors.email))}
            maxLength={SIGNUP_LIMITS.emailMax}
            required
          />
          {fieldErrors.email ? (
            <p className="mt-1 text-xs text-red-600" role="alert">{fieldErrors.email}</p>
          ) : null}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700" htmlFor="signup-phone">
            Mobile number
          </label>
          <input
            id="signup-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="10-digit Indian mobile"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (fieldErrors.phone) touchField("phone");
            }}
            onBlur={() => touchField("phone")}
            className={fieldClass(Boolean(fieldErrors.phone))}
            minLength={10}
            maxLength={14}
            required
          />
          <p className="mt-1 text-xs text-slate-500">
            10 digits starting with 6, 7, 8, or 9 (+91 optional).
          </p>
          {fieldErrors.phone ? (
            <p className="mt-1 text-xs text-red-600" role="alert">{fieldErrors.phone}</p>
          ) : null}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700" htmlFor="signup-password">
            Password
          </label>
          <input
            id="signup-password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) touchField("password");
            }}
            onBlur={() => touchField("password")}
            className={fieldClass(Boolean(fieldErrors.password))}
            minLength={SIGNUP_LIMITS.passwordMin}
            maxLength={SIGNUP_LIMITS.passwordMax}
            required
          />
          <p className="mt-1 text-xs text-slate-500">
            At least {SIGNUP_LIMITS.passwordMin} characters with one letter and one number.
          </p>
          {fieldErrors.password ? (
            <p className="mt-1 text-xs text-red-600" role="alert">{fieldErrors.password}</p>
          ) : null}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700" htmlFor="signup-referral">
            Referral code <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id="signup-referral"
            type="text"
            autoComplete="off"
            value={referralCode}
            onChange={(e) => {
              setReferralCode(e.target.value.toUpperCase());
              if (fieldErrors.referralCode) touchField("referralCode");
            }}
            onBlur={() => touchField("referralCode")}
            className={fieldClass(Boolean(fieldErrors.referralCode))}
            placeholder="Friend's code"
            maxLength={16}
          />
          <p className="mt-1 text-xs text-slate-500">
            If a friend referred you, enter their code — they receive ₹1,000 Ternigo wallet credit when
            you join.
          </p>
          {fieldErrors.referralCode ? (
            <p className="mt-1 text-xs text-red-600" role="alert">
              {fieldErrors.referralCode}
            </p>
          ) : null}
        </div>

        {error ? <p className="text-sm text-red-600" role="alert">{error}</p> : null}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-full bg-coral py-3 text-sm font-semibold text-white shadow-lg shadow-coral/20 hover:bg-coral-hover disabled:opacity-60"
        >
          {loading ? "Creating account…" : "Sign up"}
        </button>
      </form>
    </AuthFormShell>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-arctic" />}>
      <SignupForm />
    </Suspense>
  );
}
