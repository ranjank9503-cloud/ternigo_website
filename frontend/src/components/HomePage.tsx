import Link from "next/link";
import HomeHero from "@/components/home/HomeHero";
import HomeTestimonialCarousel from "@/components/home/HomeTestimonialCarousel";
import PackageCard from "@/components/PackageCard";
import TravelDestinationCard from "@/components/destinations/TravelDestinationCard";
import SiteFooter from "@/components/layout/SiteFooter";
import SiteHeader from "@/components/layout/SiteHeader";
import RevealInView from "@/components/motion/RevealInView";
import type { SiteCatalog } from "@/lib/api";

const pillars = [
  {
    title: "Smart Technology",
    copy: "Seamless booking, data-driven itinerary planning, and automation built to remove stress.",
    iconClass: "bg-sky-blue/10 text-sky-blue",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
      />
    ),
  },
  {
    title: "Travel Expertise",
    copy: "Deep destination knowledge, handpicked local partnerships, and quality-assured experiences.",
    iconClass: "bg-coral/10 text-coral",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 002 2h1.5a2.5 2.5 0 002.5-2.5V11a2 2 0 012-2h1.055"
      />
    ),
  },
  {
    title: "100% Personalised",
    copy: "Tailored itineraries designed around your pace, preferences, and individual budget.",
    iconClass: "bg-emerald-500/10 text-emerald-500",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"
      />
    ),
  },
  {
    title: "24/7 Human Support",
    copy: "Real experts accompanying you at every step. We never leave the traveller wondering.",
    iconClass: "bg-purple-500/10 text-purple-500",
    icon: (
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z"
      />
    ),
  },
];

const testimonials = [
  {
    quote:
      "Every hotel, transfer, and activity was already aligned before we landed. We just showed up and enjoyed Bali.",
    name: "Priya & Arjun",
    trip: "Bali · 8 days",
  },
  {
    quote:
      "The day-by-day plan made sense for our kids and our budget. Support on WhatsApp felt like having a friend in-country.",
    name: "Meera Shah",
    trip: "Thailand · Family escape",
  },
  {
    quote:
      "We upgraded one stay in the builder and saw the price update instantly. Booking was transparent end to end.",
    name: "Rahul Verma",
    trip: "Europe · Honeymoon",
  },
];

const steps = [
  { n: "01", title: "Discover", copy: "Inspiration & choices" },
  { n: "02", title: "Dream", copy: "Personal trip ideas" },
  { n: "03", title: "Plan", copy: "Customized itinerary" },
  { n: "04", title: "Book", copy: "Clear & transparent" },
  { n: "05", title: "Experience", copy: "On-trip 24/7 care" },
  { n: "06", title: "Remember", copy: "Stories & memories" },
];

type HomePageProps = {
  catalog: SiteCatalog;
};

export default function HomePage({ catalog }: HomePageProps) {
  const featuredDestinations =
    catalog.featuredDestinationProfiles?.length
      ? catalog.featuredDestinationProfiles
      : [];
  const featuredPackages =
    catalog.featuredPackages?.length
      ? catalog.featuredPackages
      : catalog.featuredDestinations ?? [];

  return (
    <>
      <SiteHeader />

      <HomeHero catalog={catalog} />

      <section id="why-ternigo" className="bg-arctic py-24">
        <div className="mx-auto max-w-7xl px-6">
          <RevealInView className="mx-auto mb-16 max-w-2xl text-center">
            <h2 className="mb-3 text-xs font-bold tracking-widest text-coral uppercase">
              The Ternigo Difference
            </h2>
            <p className="text-3xl font-bold text-ocean sm:text-4xl">
              The convenience of technology with the confidence of a travel expert.
            </p>
          </RevealInView>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
            {pillars.map((pillar, index) => (
              <RevealInView key={pillar.title} delayMs={index * 90}>
                <div
                  className="group h-full rounded-2xl border border-slate-100 bg-white p-8 shadow-sm transition-all motion-safe:hover:-translate-y-1 motion-safe:hover:shadow-lg motion-safe:hover:shadow-sky-blue/10"
                >
                  <div
                    className={`mb-6 flex h-12 w-12 items-center justify-center rounded-xl transition-transform motion-safe:group-hover:scale-110 ${pillar.iconClass}`}
                  >
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {pillar.icon}
                    </svg>
                  </div>
                  <h3 className="mb-3 text-xl font-bold text-ocean">{pillar.title}</h3>
                  <p className="text-sm leading-relaxed text-slate-600">{pillar.copy}</p>
                </div>
              </RevealInView>
            ))}
          </div>
        </div>
      </section>

      {featuredDestinations.length > 0 ? (
        <section id="destinations" className="border-y border-slate-100 bg-white py-24">
          <div className="mx-auto max-w-7xl px-6">
            <RevealInView className="mb-12 flex flex-col justify-between md:flex-row md:items-end">
              <div>
                <h2 className="mb-3 text-xs font-bold tracking-widest text-coral uppercase">
                  Destinations
                </h2>
                <p className="text-3xl font-bold text-ocean sm:text-4xl">
                  Where will you go next?
                </p>
              </div>
              <Link
                href="/destinations"
                className="mt-4 flex items-center gap-1 text-sm font-bold text-sky-blue transition-colors hover:text-ocean md:mt-0"
              >
                <span>All destinations</span>
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M9 5l7 7-7 7"
                  />
                </svg>
              </Link>
            </RevealInView>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              {featuredDestinations.map((destination, index) => (
                <RevealInView key={destination.slug} delayMs={index * 100}>
                  <TravelDestinationCard destination={destination} />
                </RevealInView>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section id="packages" className="bg-arctic py-24">
        <div className="mx-auto max-w-7xl px-6">
          <RevealInView className="mb-12 flex flex-col justify-between md:flex-row md:items-end">
            <div>
              <h2 className="mb-3 text-xs font-bold tracking-widest text-coral uppercase">
                Curated Journeys
              </h2>
              <p className="text-3xl font-bold text-ocean sm:text-4xl">
                Explore selected packages
              </p>
            </div>
            <Link
              href="/packages"
              className="mt-4 flex items-center gap-1 text-sm font-bold text-sky-blue transition-colors hover:text-ocean md:mt-0"
            >
              <span>View all packages</span>
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </Link>
          </RevealInView>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {featuredPackages.map((place, index) => (
              <RevealInView key={place.slug} delayMs={index * 100}>
                <PackageCard place={place} />
              </RevealInView>
            ))}
          </div>
        </div>
      </section>

      <section
        id="testimonials"
        className="scroll-mt-28 border-y border-slate-100 bg-white py-24"
        aria-labelledby="testimonials-heading"
      >
        <div className="mx-auto max-w-7xl px-6">
          <RevealInView className="mx-auto mb-12 max-w-2xl text-center">
            <h2
              id="testimonials-heading"
              className="mb-3 text-xs font-bold tracking-widest text-coral uppercase"
            >
              Traveller stories
            </h2>
            <p className="text-3xl font-bold text-ocean sm:text-4xl">Loved by explorers</p>
          </RevealInView>
          <HomeTestimonialCarousel items={testimonials} />
        </div>
      </section>

      <section id="how-it-works" className="bg-arctic py-24">
        <div className="mx-auto max-w-7xl px-6">
          <RevealInView className="mx-auto mb-16 max-w-2xl text-center">
            <h2 className="mb-3 text-xs font-bold tracking-widest text-coral uppercase">
              Simple & Personal
            </h2>
            <p className="text-3xl font-bold text-ocean sm:text-4xl">How We Build Your Journey</p>
          </RevealInView>

          <div className="relative grid grid-cols-1 gap-6 md:grid-cols-6">
            <div
              className="pointer-events-none absolute top-1/2 right-[8%] left-[8%] hidden h-px -translate-y-1/2 bg-gradient-to-r from-transparent via-sky-blue/25 to-transparent md:block"
              aria-hidden
            />
            {steps.map((step, index) => (
              <RevealInView key={step.n} delayMs={index * 70}>
                <div
                  className="relative rounded-2xl border border-slate-100 bg-white p-6 text-center transition-all motion-safe:hover:-translate-y-0.5 motion-safe:hover:border-sky-blue/20 motion-safe:hover:shadow-md"
                >
                  <span className="mb-2 block text-2xl font-black text-sky-blue/30">{step.n}</span>
                  <h4 className="mb-1 text-base font-bold text-ocean">{step.title}</h4>
                  <p className="text-xs text-slate-500">{step.copy}</p>
                </div>
              </RevealInView>
            ))}
          </div>
        </div>
      </section>

      <section id="manifesto" className="relative overflow-hidden bg-ocean-dark py-24 text-white">
        <div
          className="pointer-events-none absolute -right-20 -bottom-20 h-96 w-96 rounded-full border border-sky-blue/10 motion-safe:animate-pulse-soft"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -right-10 -bottom-10 h-64 w-64 rounded-full border border-coral/10 motion-safe:animate-pulse-soft"
          style={{ animationDelay: "1.2s" }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute top-0 left-1/2 h-64 w-[120%] -translate-x-1/2 bg-gradient-to-b from-sky-blue/5 to-transparent"
          aria-hidden
        />

        <RevealInView className="relative z-10 mx-auto max-w-4xl px-6 text-center">
          <span className="mb-4 block text-xs font-bold tracking-widest text-sky-blue uppercase">
            Born To Explore
          </span>
          <h2 className="mb-8 text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl">
            &ldquo;We were made to go. To wake up somewhere unfamiliar, and return home with
            stories we didn&apos;t have before.&rdquo;
          </h2>
          <p className="mx-auto mb-8 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
            Inspired by the Arctic tern—one of nature&apos;s greatest travellers—Ternigo exists
            to eliminate travel complexity so you can focus entirely on the experience.
          </p>
          <Link
            href="/destinations"
            className="inline-flex items-center justify-center rounded-full bg-coral px-8 py-3.5 text-base font-semibold text-white shadow-lg shadow-coral/30 transition-all motion-safe:hover:scale-[1.02] motion-safe:hover:bg-coral-hover motion-safe:active:scale-[0.98]"
          >
            Start Your Journey
          </Link>
        </RevealInView>
      </section>

      <SiteFooter destinations={catalog.inquiryDestinations} />
    </>
  );
}
