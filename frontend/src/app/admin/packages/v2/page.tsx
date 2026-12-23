"use client";

import AdminShell from "@/components/admin/AdminShell";
import AdminPackagesList from "@/components/admin/AdminPackagesList";

export default function AdminPackagesListV2Page() {
  return (
    <AdminShell>
      <AdminPackagesList version="v2" />
    </AdminShell>
  );
}
