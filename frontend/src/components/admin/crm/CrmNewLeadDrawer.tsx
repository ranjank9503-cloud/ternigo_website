"use client";

import CrmDrawer from "@/components/admin/crm/fm0/CrmDrawer";
import CrmNewLeadQuickForm from "@/components/admin/crm/CrmNewLeadQuickForm";
import { useRouter } from "next/navigation";

export default function CrmNewLeadDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();

  return (
    <CrmDrawer
      open={open}
      title="New lead"
      description="Pre-qualified · Untouched. First-contact SLA starts when you save."
      onClose={onClose}
      widthClass="max-w-[520px]"
    >
      <CrmNewLeadQuickForm
        onCancel={onClose}
        onCreated={(travellerId) => {
          onClose();
          router.push(`/admin/crm/leads/${travellerId}`);
        }}
      />
    </CrmDrawer>
  );
}