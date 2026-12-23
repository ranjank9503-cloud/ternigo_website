import LegalPageShell from "@/components/legal/LegalPageShell";
import PrivacyPolicyContent from "@/components/legal/PrivacyPolicyContent";
import { buildPageMetadata } from "@/lib/pageSeo";
import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata("privacy", {
    title: "Privacy Policy — Ternigo Trips",
    description:
      "How Tourvana Trips Private Limited (Ternigo) collects, uses, and protects your personal information.",
  });
}

export default function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      title="Privacy Policy"
      effectiveDate="October 5, 2026"
      lastUpdated="October 5, 2026"
    >
      <PrivacyPolicyContent />
    </LegalPageShell>
  );
}
