import { buildPageMetadata } from "@/lib/pageSeo";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata("login", {
    title: "Sign in — Ternigo",
    description: "Sign in to your Ternigo account to view trips, wallet, and notifications.",
  });
}

export default function LoginLayout({ children }: { children: ReactNode }) {
  return children;
}