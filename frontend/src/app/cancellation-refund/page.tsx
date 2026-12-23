import CancellationRefundPolicyContent from "@/components/legal/CancellationRefundPolicyContent";
import LegalPageShell from "@/components/legal/LegalPageShell";
import { buildPageMetadata } from "@/lib/pageSeo";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata("cancellation-refund", {
    title: "Cancellation & Refund Policy — Ternigo Trips",
    description:
      "Cancellation, refund, and Ternigo Wallet terms for bookings with Tourvana Trips Private Limited.",
  });
}

export default function CancellationRefundPolicyPage() {
  return (
    <LegalPageShell
      title="Cancellation & Refund Policy"
      effectiveDate="October 5, 2026"
      lastUpdated="October 5, 2026"
    >
      <CancellationRefundPolicyContent />
    </LegalPageShell>
  );
}
