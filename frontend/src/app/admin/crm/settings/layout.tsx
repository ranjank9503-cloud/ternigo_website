import CrmSettingsNav from "@/components/admin/crm/CrmSettingsNav";
import type { ReactNode } from "react";

export default function CrmSettingsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <CrmSettingsNav />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}