import Link from "next/link";
import TernigoLogo from "@/components/brand/TernigoLogo";
import type { InquiryDestination } from "@/lib/api";

type SiteFooterProps = {
  destinations?: InquiryDestination[];
};

export default function SiteFooter({ destinations = [] }: SiteFooterProps) {
  return (
    <footer className="border-t border-slate-800 bg-ocean py-16 text-slate-400">
      <div className="mx-auto mb-12 grid max-w-7xl grid-cols-1 gap-10 px-6 md:grid-cols-4">
        <div className="md:col-span-1">
          <div className="mb-4">
            <TernigoLogo variant="full" onDark href="/" className="!h-11 w-auto max-w-[220px]" />
          </div>
          <p className="mb-2 text-xs text-slate-400">Explore Beyond.</p>
          <p className="text-xs text-slate-400">Your Journey. Your Way.</p>
        </div>

        <div>
          <h4 className="mb-4 text-xs font-bold tracking-wider text-white uppercase">
            Packages
          </h4>
          <ul className="space-y-2 text-xs">
            {destinations.map((place) => (
              <li key={place.slug}>
                <Link href={`/book/${place.slug}`} className="transition-colors hover:text-white">
                  {place.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="mb-4 text-xs font-bold tracking-wider text-white uppercase">Company</h4>
          <ul className="space-y-2 text-xs">
            <li>
              <Link href="/#manifesto" className="transition-colors hover:text-white">
                About Us
              </Link>
            </li>
            <li>
              <Link href="/#why-ternigo" className="transition-colors hover:text-white">
                Why Ternigo
              </Link>
            </li>
            <li>
              <Link href="/#how-it-works" className="transition-colors hover:text-white">
                Our Process
              </Link>
            </li>
            <li>
              <Link href="/destinations" className="transition-colors hover:text-white">
                All Packages
              </Link>
            </li>
            <li>
              <Link href="/faq" className="transition-colors hover:text-white">
                FAQ
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="mb-4 text-xs font-bold tracking-wider text-white uppercase">
            Contact & Assistance
          </h4>
          <p className="mb-2 text-xs text-slate-400">24/7 Traveller Support</p>
          <a
            href="mailto:support@teringo.in"
            className="mb-4 block text-xs font-medium text-white hover:text-sky-blue"
          >
            support@teringo.in
          </a>
          <span className="inline-block rounded-full bg-emerald-500/10 px-3 py-1 text-[10px] font-semibold text-emerald-400">
            ● Live Experts Online
          </span>
        </div>
      </div>

      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between border-t border-slate-800/80 px-6 pt-8 text-xs text-slate-500 sm:flex-row">
        <p>© 2026 Ternigo Trips. All rights reserved.</p>
        <div className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2 sm:mt-0 sm:justify-end">
          <Link href="/privacy" className="transition-colors hover:text-slate-300">
            Privacy Policy
          </Link>
          <Link href="/terms" className="transition-colors hover:text-slate-300">
            Terms & Conditions
          </Link>
          <Link href="/cancellation-refund" className="transition-colors hover:text-slate-300">
            Cancellation & Refund
          </Link>
        </div>
      </div>
    </footer>
  );
}
