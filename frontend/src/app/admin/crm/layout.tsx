import CrmAppShell from "@/components/admin/crm/CrmAppShell";
import CrmOverdueGuard from "@/components/admin/crm/CrmOverdueGuard";
import type { ReactNode } from "react";
import "@/styles/crm-theme.css";

export default function CrmLayout({ children }: { children: ReactNode }) {
  return (
    <CrmAppShell>
      <CrmOverdueGuard />
      {children}
    </CrmAppShell>
  );
}
