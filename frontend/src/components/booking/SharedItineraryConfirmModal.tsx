"use client";

import { confirmSharedItinerary } from "@/lib/api";
import {
  SIGNUP_LIMITS,
  type SignupField,
  validateSignupForm,
} from "@/lib/signupValidation";
import { setUserToken } from "@/lib/travelerAuth";
import { useState } from "react";

type Props = {
  open: boolean;
  shareToken: string;
  defaultFullName: string;
  defaultEmail: string;
  defaultPhone: string;
  onClose: () => void;
  onSuccess: (bookingId: string) => void;
};

function fieldClass(hasError: boolean) {
  return `mt-1 w-full rounded-xl border px-3 py-2.5 text-sm outline-none ring-forest/30 focus:ring-2 ${
    hasError ? "border-red-400" : "border-stone-200 focus:border-forest"
  }`;
}

export default function SharedItineraryConfirmModal({
  open,
  shareToken,
  defaultFullName,
  defaultEmail,
  defaultPhone,
  onClose,
  onSuccess,
}: Props) {
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [fullName, setFullName] = useState(defaultFullName);
  const [email, setEmail] = useState(defaultEmail);
  const [phone, setPhone] = useState(defaultPhone);
  const [password, setPassword] = useState("");
  const [referralCode, setReferralCode] = useState("");
  const [login, setLogin] = useState(defaultEmail || defaultPhone);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<SignupField, string>>>({});
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (mode === "signup") {
        const check = validateSignupForm({ fullName, email, phone, password, referralCode });
        if (!check.ok) {
          setFieldErrors(check.fieldErrors);
          setLoading(false);
          return;
        }
        const normalized = check.normalized!;
        const result = await confirmSharedItinerary(shareToken, {
          mode: "signup",
          ...normalized,
        });
        setUserToken(result.token);
        onSuccess(result.booking.id);
        return;
      }

      if (!login.trim() || !password) {
        setError("Email or mobile and password are required.");
        setLoading(false);
        return;
      }

      const result = await confirmSharedItinerary(shareToken, {
        mode: "login",
        login: login.trim(),
        password,
      });
      setUserToken(result.token);
      onSuccess(result.booking.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not confirm itinerary.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-itinerary-title"
    >
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        <h2 id="confirm-itinerary-title" className="text-xl font-bold text-ocean">
          Confirm your itinerary
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Create a Ternigo account (or sign in) so we can save this trip and follow up with you.
        </p>

        <div className="mt-4 flex gap-2 rounded-xl bg-stone-100 p-1 text-sm">
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={`flex-1 rounded-lg py-2 font-medium ${
              mode === "signup" ? "bg-white text-ocean shadow-sm" : "text-stone-600"
            }`}
          >
            New account
          </button>
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`flex-1 rounded-lg py-2 font-medium ${
              mode === "login" ? "bg-white text-ocean shadow-sm" : "text-stone-600"
            }`}
          >
            Sign in
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-5 space-y-4" noValidate>
          {mode === "signup" ? (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="confirm-name">
                  Full name
                </label>
                <input
                  id="confirm-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={fieldClass(Boolean(fieldErrors.fullName))}
                  autoComplete="name"
                />
                {fieldErrors.fullName ? (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.fullName}</p>
                ) : null}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="confirm-email">
                  Email
                </label>
                <input
                  id="confirm-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={fieldClass(Boolean(fieldErrors.email))}
                  autoComplete="email"
                />
                {fieldErrors.email ? (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
                ) : null}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="confirm-phone">
                  Mobile number
                </label>
                <input
                  id="confirm-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={fieldClass(Boolean(fieldErrors.phone))}
                  autoComplete="tel"
                />
                {fieldErrors.phone ? (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.phone}</p>
                ) : null}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="confirm-pass">
                  Password
                </label>
                <input
                  id="confirm-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={fieldClass(Boolean(fieldErrors.password))}
                  autoComplete="new-password"
                  minLength={SIGNUP_LIMITS.passwordMin}
                />
                {fieldErrors.password ? (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>
                ) : null}
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="confirm-referral">
                  Referral code <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="confirm-referral"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                  className={fieldClass(Boolean(fieldErrors.referralCode))}
                  autoComplete="off"
                  placeholder="Friend's code"
                />
                {fieldErrors.referralCode ? (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.referralCode}</p>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-700" htmlFor="confirm-login">
                  Email or mobile
                </label>
                <input
                  id="confirm-login"
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                  className={fieldClass(false)}
                  autoComplete="username"
                />
              </div>
              <div>
                <label
                  className="block text-sm font-medium text-slate-700"
                  htmlFor="confirm-login-pass"
                >
                  Password
                </label>
                <input
                  id="confirm-login-pass"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={fieldClass(false)}
                  autoComplete="current-password"
                />
              </div>
            </>
          )}

          {error ? <p className="text-sm text-red-600">{error}</p> : null}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-stone-200 py-2.5 text-sm font-semibold text-stone-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-xl bg-forest py-2.5 text-sm font-semibold text-white hover:bg-forest-light disabled:opacity-60"
            >
              {loading ? "Confirming…" : "Confirm itinerary"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
