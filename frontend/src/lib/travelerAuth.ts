const STORAGE_KEY = "ternigo_user_token";

export function getUserToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(STORAGE_KEY);
}

export function setUserToken(token: string) {
  localStorage.setItem(STORAGE_KEY, token.trim());
}

export function clearUserToken() {
  localStorage.removeItem(STORAGE_KEY);
}

export type TravelerUser = {
  id: string;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  referralCode?: string;
  createdAt: string;
  updatedAt: string;
};
