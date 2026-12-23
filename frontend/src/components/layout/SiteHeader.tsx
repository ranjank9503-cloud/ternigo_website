import TernigoLogo from "@/components/brand/TernigoLogo";
import SiteHeaderAuth from "@/components/layout/SiteHeaderAuth";
import SiteHeaderMobileMenu from "@/components/layout/SiteHeaderMobileMenu";
import SiteHeaderThemeNav from "@/components/layout/SiteHeaderThemeNav";
import Link from "next/link";

type SiteHeaderProps = {
  variant?: "dark" | "light";
};

export default function SiteHeader({ variant = "dark" }: SiteHeaderProps) {
  const isOverlay = variant === "dark";

  return (
    <header
      className={`top-0 z-50 w-full border-b border-slate-200/90 bg-white/95 text-slate-800 shadow-sm backdrop-blur-md ${
        isOverlay ? "fixed right-0 left-0" : "sticky"
      }`}
    >
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6">
        <div className="flex items-center">
          <TernigoLogo variant="full" priority />
        </div>

        <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
          <Link href="/destinations" className="transition-colors hover:text-coral">
            Destinations
          </Link>
          <Link href="/packages" className="transition-colors hover:text-coral">
            Packages
          </Link>
          <SiteHeaderThemeNav />
          <Link href="/#why-ternigo" className="transition-colors hover:text-coral">
            Why Ternigo
          </Link>
          <Link href="/#testimonials" className="transition-colors hover:text-coral">
            Stories
          </Link>
          <Link href="/#how-it-works" className="transition-colors hover:text-coral">
            How It Works
          </Link>
          <Link href="/#manifesto" className="transition-colors hover:text-coral">
            Our Story
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-1 sm:gap-3">
          <SiteHeaderMobileMenu />
          <SiteHeaderAuth />
        </div>
      </div>
    </header>
  );
}
