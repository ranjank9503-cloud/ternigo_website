/** Keep in sync with backend/src/signupValidation.js */

export const SIGNUP_LIMITS = {
  fullNameMin: 2,
  fullNameMax: 50,
  passwordMin: 8,
  passwordMax: 128,
  emailMax: 255,
} as const;

export type SignupField = "fullName" | "email" | "phone" | "password" | "referralCode";

const EMAIL_RE =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

const FULL_NAME_RE = /^[a-zA-Z]+(?:\s+[a-zA-Z]+)*$/;

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "tempmail.com",
  "10minutemail.com",
  "yopmail.com",
  "throwaway.email",
]);

export function normalizeSignupPhone(raw: string): string {
  let digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  return digits;
}

export type SignupValues = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  referralCode?: string;
};

function normalizeReferralCodeInput(raw: string): string {
  return String(raw ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function validateSignupField(
  field: SignupField,
  values: Partial<SignupValues>,
): string | null {
  const result = validateSignupForm({
    fullName: values.fullName ?? "",
    email: values.email ?? "",
    phone: values.phone ?? "",
    password: values.password ?? "",
    referralCode: values.referralCode ?? "",
  });
  if (result.ok) return null;
  return result.fieldErrors[field] ?? null;
}

export function validateSignupForm(values: SignupValues): {
  ok: boolean;
  fieldErrors: Partial<Record<SignupField, string>>;
  normalized?: SignupValues;
} {
  const fieldErrors: Partial<Record<SignupField, string>> = {};

  const name = String(values.fullName ?? "").trim().replace(/\s+/g, " ");
  if (!name) {
    fieldErrors.fullName = "Full name is required.";
  } else if (name.length < 2 || name.length > 50) {
    fieldErrors.fullName = "Full name must be 2–50 characters.";
  } else if (!FULL_NAME_RE.test(name)) {
    fieldErrors.fullName = "Use letters and spaces only (as on your government ID).";
  }

  const emailNorm = String(values.email ?? "").trim().toLowerCase();
  if (!emailNorm) {
    fieldErrors.email = "Email is required.";
  } else if (emailNorm.length > 255) {
    fieldErrors.email = "Email is too long.";
  } else if (!EMAIL_RE.test(emailNorm)) {
    fieldErrors.email = "Enter a valid email address.";
  } else {
    const domain = emailNorm.split("@")[1] ?? "";
    if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
      fieldErrors.email =
        "Please use a permanent email address (disposable emails are not allowed).";
    }
  }

  const phoneDigits = normalizeSignupPhone(values.phone);
  if (!String(values.phone ?? "").trim()) {
    fieldErrors.phone = "Mobile number is required.";
  } else if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
    fieldErrors.phone = "Enter a valid 10-digit Indian mobile number (starts with 6–9).";
  }

  const pass = String(values.password ?? "");
  if (!pass) {
    fieldErrors.password = "Password is required.";
  } else if (pass.length < 8 || pass.length > 128) {
    fieldErrors.password = "Password must be 8–128 characters.";
  } else if (!/[a-zA-Z]/.test(pass) || !/\d/.test(pass)) {
    fieldErrors.password = "Password must include at least one letter and one number.";
  }

  const referralRaw = String(values.referralCode ?? "").trim();
  let referralCodeNormalized: string | undefined;
  if (referralRaw) {
    referralCodeNormalized = normalizeReferralCodeInput(referralRaw);
    if (referralCodeNormalized.length < 4) {
      fieldErrors.referralCode = "Enter a valid referral code.";
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }

  return {
    ok: true,
    fieldErrors: {},
    normalized: {
      fullName: name,
      email: emailNorm,
      phone: phoneDigits,
      password: pass,
      ...(referralCodeNormalized ? { referralCode: referralCodeNormalized } : {}),
    },
  };
}
