import LegalPageShell from "@/components/legal/LegalPageShell";
import TermsAndConditionsContent from "@/components/legal/TermsAndConditionsContent";
import { buildPageMetadata } from "@/lib/pageSeo";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata("terms", {
    title: "Terms & Conditions — Ternigo Trips",
    description:
      "Terms and conditions for using Ternigo (Tourvana Trips Private Limited) travel services and platform.",
  });
}

export default function TermsPage() {
  return (
    <LegalPageShell
      title="Terms and Conditions"
      effectiveDate="October 5, 2026"
      lastUpdated="October 5, 2026"
    >
      <TermsAndConditionsContent />
    </LegalPageShell>
  );
}
