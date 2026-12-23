import Link from "next/link";
import SiteHeader from "@/components/layout/SiteHeader";

export default function NotFound() {
  return (
    <>
      <SiteHeader variant="light" />
      <main className="flex min-h-screen flex-col items-center justify-center bg-arctic px-6 pt-20 text-center">
        <h1 className="mb-2 text-2xl font-bold text-ocean">Page not found</h1>
        <p className="mb-6 text-slate-600">This package or booking could not be found.</p>
        <Link href="/destinations" className="text-sm font-semibold text-coral hover:text-coral-hover">
          View packages →
        </Link>
      </main>
    </>
  );
}
