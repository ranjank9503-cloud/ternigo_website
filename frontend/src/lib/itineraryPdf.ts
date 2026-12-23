import { getAdminToken } from "@/lib/adminAuth";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

function filenameFromDisposition(header: string | null, fallback: string) {
  if (!header) return fallback;
  const match = /filename\*?=(?:UTF-8''|")?([^";]+)/i.exec(header);
  if (!match?.[1]) return fallback;
  try {
    return decodeURIComponent(match[1].replace(/"/g, "").trim());
  } catch {
    return fallback;
  }
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

async function downloadPdfFromResponse(res: Response, fallbackFilename: string) {
  if (!res.ok) {
    let message = "Could not download PDF.";
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }
  const blob = await res.blob();
  const filename = filenameFromDisposition(
    res.headers.get("Content-Disposition"),
    fallbackFilename,
  );
  triggerBlobDownload(blob, filename);
}

export function sharedItineraryPdfUrl(shareToken: string) {
  return `${API_BASE}/api/bookings/shared/${encodeURIComponent(shareToken)}/itinerary.pdf`;
}

export function bookingItineraryPdfUrl(bookingId: string) {
  return `${API_BASE}/api/bookings/${encodeURIComponent(bookingId)}/itinerary.pdf`;
}

export async function downloadSharedItineraryPdf(shareToken: string) {
  const res = await fetch(sharedItineraryPdfUrl(shareToken));
  await downloadPdfFromResponse(res, "Ternigo-itinerary.pdf");
}

export async function downloadBookingItineraryPdf(bookingId: string) {
  const res = await fetch(bookingItineraryPdfUrl(bookingId));
  await downloadPdfFromResponse(res, `Ternigo-${bookingId.slice(0, 8)}.pdf`);
}

export async function downloadAdminItineraryPdf(bookingId: string) {
  const token = getAdminToken();
  if (!token) throw new Error("Admin session expired. Sign in again.");
  const res = await fetch(
    `${API_BASE}/api/admin/bookings/${encodeURIComponent(bookingId)}/itinerary.pdf`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  await downloadPdfFromResponse(res, `Ternigo-${bookingId.slice(0, 8)}.pdf`);
}
