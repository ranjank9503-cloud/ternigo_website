import { clearAdminSession } from "@/lib/adminSession";

const STORAGE_KEY = "ternigo_admin_token";
const LEGACY_SESSION_KEY = STORAGE_KEY;

function readStoredToken(): string | null {
  const fromLocal = localStorage.getItem(STORAGE_KEY);
  if (fromLocal) return fromLocal;
  const legacy = sessionStorage.getItem(LEGACY_SESSION_KEY);
  if (legacy) {
    localStorage.setItem(STORAGE_KEY, legacy);
    sessionStorage.removeItem(LEGACY_SESSION_KEY);
    return legacy;
  }
  return null;
}

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return readStoredToken();
}

export function setAdminToken(token: string) {
  const value = token.trim();
  localStorage.setItem(STORAGE_KEY, value);
  sessionStorage.removeItem(LEGACY_SESSION_KEY);
}

export function clearAdminToken() {
  localStorage.removeItem(STORAGE_KEY);
  sessionStorage.removeItem(LEGACY_SESSION_KEY);
  clearAdminSession();
}
