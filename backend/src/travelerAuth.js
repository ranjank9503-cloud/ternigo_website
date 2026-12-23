import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { validateSignupFields } from "./signupValidation.js";

const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function getAuthSigningKey() {
  const key =
    process.env.USER_AUTH_SECRET?.trim() ||
    process.env.AUTH_TOKEN_SECRET?.trim() ||
    process.env.ADMIN_TOKEN_SECRET?.trim() ||
    process.env.ADMIN_PASSWORD?.trim() ||
    "";
  return key;
}

export function isUserAuthConfigured() {
  return Boolean(getAuthSigningKey());
}

export function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = scryptSync(String(password), salt, 64);
  return `scrypt:${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function verifyPassword(password, stored) {
  if (!stored || typeof stored !== "string") return false;
  const parts = stored.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const salt = Buffer.from(parts[1], "hex");
  const expected = Buffer.from(parts[2], "hex");
  const hash = scryptSync(String(password), salt, 64);
  if (hash.length !== expected.length) return false;
  return timingSafeEqual(hash, expected);
}

export function createUserSessionToken(userId) {
  const exp = Date.now() + SESSION_MS;
  const payload = `user:${userId}:${exp}`;
  const sig = createHmac("sha256", getAuthSigningKey()).update(payload).digest("hex");
  return Buffer.from(`${payload}:${sig}`).toString("base64url");
}

export function verifyUserSessionToken(token) {
  try {
    const key = getAuthSigningKey();
    if (!key) return null;

    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const lastColon = decoded.lastIndexOf(":");
    if (lastColon === -1) return null;

    const payload = decoded.slice(0, lastColon);
    const sig = decoded.slice(lastColon + 1);
    const expectedSig = createHmac("sha256", key).update(payload).digest("hex");
    if (!safeEqual(sig, expectedSig)) return null;

    const match = /^user:([^:]+):(\d+)$/.exec(payload);
    if (!match) return null;
    const userId = match[1];
    const exp = Number(match[2]);
    if (!userId || !Number.isFinite(exp) || Date.now() > exp) return null;
    return userId;
  } catch {
    return null;
  }
}

export function resolveUserIdFromRequest(req) {
  if (!isUserAuthConfigured()) return null;
  const header = req.headers.authorization ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const token = match?.[1]?.trim();
  if (!token) return null;
  return verifyUserSessionToken(token);
}

export function requireUser(req, res, next) {
  if (!isUserAuthConfigured()) {
    res.status(503).json({
      error: "Traveler sign-in is not configured. Set USER_AUTH_SECRET on the API.",
    });
    return;
  }

  const header = req.headers.authorization ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const token = match?.[1]?.trim();
  const userId = token ? verifyUserSessionToken(token) : null;

  if (!userId) {
    res.status(401).json({ error: "Unauthorized." });
    return;
  }

  req.userId = userId;
  next();
}

export function validateSignupBody(body) {
  const result = validateSignupFields({
    fullName: body?.fullName,
    email: body?.email,
    phone: body?.phone,
    password: body?.password,
    referralCode: body?.referralCode,
  });
  if (result.errors) {
    return { error: result.error, status: 400, fieldErrors: result.errors };
  }
  return result;
}

export function validateLoginBody(body) {
  const login = String(body?.login ?? body?.email ?? "").trim();
  const password = String(body?.password ?? "");
  if (!login) {
    return { error: "Email or mobile number is required.", status: 400 };
  }
  if (!password) {
    return { error: "Password is required.", status: 400 };
  }
  return { login, password };
}
