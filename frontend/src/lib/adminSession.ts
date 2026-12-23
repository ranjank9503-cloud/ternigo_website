import type { AdminSessionProfile } from "@/lib/adminPermissions";

const PROFILE_KEY = "ternigo_admin_profile";
const LEGACY_PROFILE_KEY = PROFILE_KEY;

function readStoredProfile(): AdminSessionProfile | null {
  const raw =
    localStorage.getItem(PROFILE_KEY) ?? sessionStorage.getItem(LEGACY_PROFILE_KEY);
  if (!raw) return null;
  try {
    const profile = JSON.parse(raw) as AdminSessionProfile;
    if (!localStorage.getItem(PROFILE_KEY)) {
      localStorage.setItem(PROFILE_KEY, raw);
      sessionStorage.removeItem(LEGACY_PROFILE_KEY);
    }
    return profile;
  } catch {
    return null;
  }
}

export function getAdminSession(): AdminSessionProfile | null {
  if (typeof window === "undefined") return null;
  return readStoredProfile();
}

export function setAdminSession(profile: AdminSessionProfile) {
  const raw = JSON.stringify(profile);
  localStorage.setItem(PROFILE_KEY, raw);
  sessionStorage.removeItem(LEGACY_PROFILE_KEY);
}

export function clearAdminSession() {
  localStorage.removeItem(PROFILE_KEY);
  sessionStorage.removeItem(LEGACY_PROFILE_KEY);
}
