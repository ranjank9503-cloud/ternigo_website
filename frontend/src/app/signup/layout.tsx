import { buildPageMetadata } from "@/lib/pageSeo";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export async function generateMetadata(): Promise<Metadata> {
  return buildPageMetadata("signup", {
    title: "Create account — Ternigo",
    description: "Create your Ternigo account to save trips, get updates, and book faster.",
  });
}

export default function SignupLayout({ children }: { children: ReactNode }) {
  return children;
}