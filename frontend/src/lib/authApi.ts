import { API_BASE } from "@/lib/api";
import type { TravelerUser } from "@/lib/travelerAuth";
import { getUserToken } from "@/lib/travelerAuth";

async function parseError(res: Response) {
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    fieldErrors?: Partial<Record<string, string>>;
  };
  const err = new Error(typeof data.error === "string" ? data.error : "Request failed.") as Error & {
    fieldErrors?: Partial<Record<string, string>>;
  };
  if (data.fieldErrors && typeof data.fieldErrors === "object") {
    err.fieldErrors = data.fieldErrors;
  }
  throw err;
}

export async function signupTraveler(payload: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  referralCode?: string;
}): Promise<{ token: string; user: TravelerUser }> {
  const res = await fetch(`${API_BASE}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) await parseError(res);
  return res.json();
}

export async function loginTraveler(payload: {
  login: string;
  password: string;
}): Promise<{ token: string; user: TravelerUser }> {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) await parseError(res);
  return res.json();
}

export type AccountTripPhase =
  | "enquiry"
  | "planning"
  | "confirmed"
  | "completed"
  | "cancelled";

export type AccountTripSummary = {
  kind: "inquiry" | "booking";
  id: string;
  phase: AccountTripPhase;
  status: string;
  statusLabel: string;
  destinationLabel: string;
  travelStyle: string;
  duration: string;
  travelers: number | null;
  startDate: string | null;
  endDate: string | null;
  dayCount: number | null;
  createdAt: string;
  href: string | null;
  packageLabel?: string | null;
  notesPreview?: string | null;
  dealStatus?: string | null;
  dealNumber?: number | null;
  dealId?: string | null;
  portalHref?: string | null;
  estimatedTotal?: number | null;
  walletAppliedInr?: number | null;
  updatedAt?: string;
};

export type TravelerWalletLedgerEntry = {
  id: string;
  deltaPaise: number;
  balanceAfterPaise: number;
  entryType: string;
  note: string;
  bookingId: string | null;
  createdAt: string;
};

export async function fetchTravelerWallet(): Promise<{
  balanceInr: number;
  balancePaise: number;
  ledger: TravelerWalletLedgerEntry[];
}> {
  const token = getUserToken();
  if (!token) throw new Error("Not signed in.");
  const res = await fetch(`${API_BASE}/api/auth/wallet`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) await parseError(res);
  return res.json();
}

export type AccountTripsGrouped = {
  enquiry: AccountTripSummary[];
  planning: AccountTripSummary[];
  confirmed: AccountTripSummary[];
  completed: AccountTripSummary[];
  cancelled: AccountTripSummary[];
};

export async function fetchAccountTrips(): Promise<{
  trips: AccountTripSummary[];
  grouped: AccountTripsGrouped;
}> {
  const token = getUserToken();
  if (!token) throw new Error("Not signed in.");
  const res = await fetch(`${API_BASE}/api/auth/trips`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) await parseError(res);
  return res.json();
}

export type PortalProgressStep = {
  id: string;
  label: string;
  state: "done" | "current" | "upcoming";
};

export type PortalDocumentSlot = {
  id: string;
  title: string;
  hint: string;
  canUpload: boolean;
  upload: {
    id: string;
    status: string;
    statusLabel: string;
    reviewerNote: string;
    originalFilename: string;
    uploadedAt: string;
  } | null;
};

export type PortalPaymentRow = {
  id: string;
  amountPaise: number;
  currency: string;
  status: string;
  paidAt: string | null;
  receiptNumber: string | null;
  paymentLinkUrl: string | null;
};

export type TravelerPortalPayload = {
  dealId: string;
  dealNumber: number | null;
  dealStatus: string;
  destinationLabel: string;
  journeyId: string | null;
  journeyNumber: string | null;
  departureDate: string | null;
  returnDate: string | null;
  progress: PortalProgressStep[];
  payments: PortalPaymentRow[];
  paidPaise: number;
  pendingPaymentLink: string | null;
  documents: PortalDocumentSlot[];
  itinerary: {
    label: string;
    sharePath: string;
    itineraryDayCount: number | null;
  } | null;
  travelKit: {
    voucherReady: boolean;
    voucherGeneratedAt: string | null;
    message: string;
  };
  onTrip?: boolean;
  todayCheckIn?: {
    mood: string;
    note: string;
    needsHelp: boolean;
    checkInDate: string;
  } | null;
};

export async function fetchTravelerPortalDeal(dealId: string): Promise<TravelerPortalPayload> {
  const token = getUserToken();
  if (!token) throw new Error("Not signed in.");
  const res = await fetch(`${API_BASE}/api/auth/portal/deals/${encodeURIComponent(dealId)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) await parseError(res);
  const data = await res.json();
  return data.portal as TravelerPortalPayload;
}

export async function submitPortalDailyCheckIn(
  dealId: string,
  payload: { mood?: string; note?: string; needsHelp?: boolean },
): Promise<void> {
  const token = getUserToken();
  if (!token) throw new Error("Not signed in.");
  const res = await fetch(
    `${API_BASE}/api/auth/portal/deals/${encodeURIComponent(dealId)}/daily-check-in`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    },
  );
  if (!res.ok) await parseError(res);
}

export async function uploadPortalDocument(
  dealId: string,
  documentType: string,
  file: File,
): Promise<void> {
  const token = getUserToken();
  if (!token) throw new Error("Not signed in.");
  const body = new FormData();
  body.append("file", file);
  const res = await fetch(
    `${API_BASE}/api/auth/portal/deals/${encodeURIComponent(dealId)}/documents/${encodeURIComponent(documentType)}`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body,
    },
  );
  if (!res.ok) await parseError(res);
}

export async function patchTravellerContactDetails(body: {
  fullName?: string;
  email?: string;
  phone?: string;
}): Promise<TravelerUser> {
  const token = getUserToken();
  if (!token) throw new Error("Not signed in.");
  const res = await fetch(`${API_BASE}/api/auth/portal/traveller-details`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) await parseError(res);
  const data = await res.json();
  return data.user as TravelerUser;
}

export async function fetchCurrentTraveler(): Promise<TravelerUser | null> {
  const token = getUserToken();
  if (!token) return null;

  const res = await fetch(`${API_BASE}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status === 401) return null;
  if (!res.ok) await parseError(res);
  const data = await res.json();
  return data.user as TravelerUser;
}

export type TravelerNotification = {
  id: string;
  userId: string;
  kind: string;
  title: string;
  body: string;
  href: string | null;
  readAt: string | null;
  createdAt: string;
  metadata?: Record<string, unknown>;
};

async function authFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getUserToken();
  if (!token) throw new Error("Not signed in.");
  const res = await fetch(`${API_BASE}/api/auth${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === "string" ? data.error : "Request failed.");
  }
  return data as T;
}

export async function fetchTravelerNotifications(limit = 50): Promise<{
  notifications: TravelerNotification[];
  unreadCount: number;
}> {
  return authFetch(`/notifications?limit=${limit}`);
}

export async function fetchTravelerUnreadNotificationCount(): Promise<number> {
  const data = await authFetch<{ count: number }>("/notifications/unread-count");
  return data.count ?? 0;
}

export async function markTravelerNotificationRead(id: string): Promise<void> {
  await authFetch(`/notifications/${id}/read`, { method: "PATCH", body: "{}" });
}

export async function markAllTravelerNotificationsRead(): Promise<void> {
  await authFetch("/notifications/read-all", { method: "POST", body: "{}" });
}
