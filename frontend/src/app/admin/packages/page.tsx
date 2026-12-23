"use client";

import AdminShell from "@/components/admin/AdminShell";
import AdminPackagesList from "@/components/admin/AdminPackagesList";

export default function AdminPackagesListV1Page() {
  return (
    <AdminShell>
      <AdminPackagesList version="v1" />
    </AdminShell>
  );
}
