import { normalizeReferralCode } from "./referralCodes.js";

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

export function normalizeSignupPhone(raw) {
  let digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    digits = digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    digits = digits.slice(1);
  }
  return digits;
}

export function validateSignupFields({ fullName, email, phone, password, referralCode }) {
  const errors = {};

  const name = String(fullName ?? "").trim().replace(/\s+/g, " ");
  if (!name) {
    errors.fullName = "Full name is required.";
  } else if (name.length < 2 || name.length > 50) {
    errors.fullName = "Full name must be 2–50 characters.";
  } else if (!FULL_NAME_RE.test(name)) {
    errors.fullName = "Use letters and spaces only (as on your government ID).";
  }

  const emailNorm = String(email ?? "").trim().toLowerCase();
  if (!emailNorm) {
    errors.email = "Email is required.";
  } else if (emailNorm.length > 255) {
    errors.email = "Email is too long.";
  } else if (!EMAIL_RE.test(emailNorm)) {
    errors.email = "Enter a valid email address.";
  } else {
    const domain = emailNorm.split("@")[1] ?? "";
    if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
      errors.email = "Please use a permanent email address (disposable emails are not allowed).";
    }
  }

  const phoneDigits = normalizeSignupPhone(phone);
  if (!String(phone ?? "").trim()) {
    errors.phone = "Mobile number is required.";
  } else if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
    errors.phone = "Enter a valid 10-digit Indian mobile number (starts with 6–9).";
  }

  const pass = String(password ?? "");
  if (!pass) {
    errors.password = "Password is required.";
  } else if (pass.length < 8 || pass.length > 128) {
    errors.password = "Password must be 8–128 characters.";
  } else if (!/[a-zA-Z]/.test(pass) || !/\d/.test(pass)) {
    errors.password = "Password must include at least one letter and one number.";
  }

  let referralCodeNormalized;
  const referralRaw = String(referralCode ?? "").trim();
  if (referralRaw) {
    referralCodeNormalized = normalizeReferralCode(referralRaw);
    if (referralCodeNormalized.length < 4) {
      errors.referralCode = "Enter a valid referral code.";
    }
  }

  if (Object.keys(errors).length > 0) {
    return { errors, error: Object.values(errors)[0] };
  }

  return {
    fullName: name,
    email: emailNorm,
    phone: phoneDigits,
    password: pass,
    ...(referralCodeNormalized ? { referralCode: referralCodeNormalized } : {}),
  };
}
