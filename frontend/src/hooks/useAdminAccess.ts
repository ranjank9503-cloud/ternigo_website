"use client";

import { getAdminToken } from "@/lib/adminAuth";
import { fetchAdminMe } from "@/lib/adminApi";
import {
  canAccessAdminPath,
  firstAllowedAdminPath,
  type AdminSessionProfile,
} from "@/lib/adminPermissions";
import { getAdminSession, setAdminSession } from "@/lib/adminSession";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function useAdminAccess() {
  const router = useRouter();
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<AdminSessionProfile | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      if (!getAdminToken()) {
        router.replace("/admin/login");
        return;
      }

      let session = getAdminSession();
      if (!session) {
        try {
          session = await fetchAdminMe();
          setAdminSession(session);
        } catch {
          router.replace("/admin/login");
          return;
        }
      }

      if (cancelled) return;

      if (!canAccessAdminPath(session, pathname)) {
        router.replace(firstAllowedAdminPath(session));
        return;
      }

      setProfile(session);
      setReady(true);
    }

    run();
    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  return { ready, profile };
}
