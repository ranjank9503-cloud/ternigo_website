import TernigoLogo from "@/components/brand/TernigoLogo";
import SiteFooter from "@/components/layout/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";
import Link from "next/link";
import type { ReactNode } from "react";

type AuthFormShellProps = {
  title: string;
  description: string;
  children: ReactNode;
  footerLink?: { href: string; label: string };
};

export default function AuthFormShell({
  title,
  description,
  children,
  footerLink,
}: AuthFormShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-arctic">
      <SiteHeader variant="light" />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-lg shadow-slate-200/50">
          <TernigoLogo variant="full" href="/" wrapperClassName="mb-6" />
          <h1 className="font-display text-2xl font-semibold text-ocean">{title}</h1>
          <p className="mt-2 text-sm text-slate-600">{description}</p>
          <div className="mt-6">{children}</div>
          {footerLink ? (
            <p className="mt-6 text-center text-sm text-slate-600">
              <Link href={footerLink.href} className="font-semibold text-coral hover:underline">
                {footerLink.label}
              </Link>
            </p>
          ) : null}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
