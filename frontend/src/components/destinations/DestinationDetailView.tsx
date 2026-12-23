import Image from "next/image";
import Link from "next/link";
import PackageCard from "@/components/PackageCard";
import DestinationBestMonths from "@/components/destinations/detail/DestinationBestMonths";
import DestinationCurrencyWidget from "@/components/destinations/detail/DestinationCurrencyWidget";
import DestinationDetailHero from "@/components/destinations/detail/DestinationDetailHero";
import DestinationExperiencesSection from "@/components/destinations/detail/DestinationExperiencesSection";
import DestinationImportantBanners from "@/components/destinations/detail/DestinationImportantBanners";
import DestinationLibraryStaysSection from "@/components/destinations/detail/DestinationLibraryStaysSection";
import DestinationLocalTime from "@/components/destinations/detail/DestinationLocalTime";
import DestinationMapEmbed from "@/components/destinations/detail/DestinationMapEmbed";
import DestinationPlaceRules from "@/components/destinations/detail/DestinationPlaceRules";
import { DestinationAboutBlock } from "@/components/destinations/DestinationDetailAnimations";
import ExpandableDescription from "@/components/shared/ExpandableDescription";
import type { TravelDestinationProfile } from "@/lib/api";
import { mediaSrc } from "@/lib/media";

type Props = {
  destination: TravelDestinationProfile;
};

export default function DestinationDetailView({ destination }: Props) {
  /** Only properties with a live `/stays/[slug]` page (from property profiles). */
  const bookableStays = destination.properties ?? [];
  const blogLinks = (destination.relatedBlogIds ?? []).filter((id) => /^https?:\/\//i.test(id.trim()));
  const listedPackageSlugs = new Set(destination.packages.map((pkg) => pkg.slug));
  const extraItinerarySlugs = (destination.relatedItinerarySlugs ?? []).filter(
    (slug) => slug.trim() && !listedPackageSlugs.has(slug),
  );

  const resolvedHeroImages = destination.heroImages
    .map((url) => mediaSrc(url))
    .filter((src) => src.startsWith("http"))
    .slice(0, 6);

  const heroImage =
    resolvedHeroImages[0] ||
    mediaSrc(destination.thumbnailImage) ||
    "https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&q=80";

  /** Extra carousel images under the banner (image 1 stays in the hero). */
  const heroGalleryImages =
    resolvedHeroImages.length > 1 ? resolvedHeroImages.slice(1) : [];

  return (
    <>
      <div className="motion-safe:animate-fade-in-up overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-lg shadow-sky-blue/5">
        <DestinationDetailHero
          name={destination.name}
          destinationType={destination.destinationType}
          vibes={destination.vibes ?? []}
          recommendedDuration={destination.recommendedDuration}
          heroImage={heroImage}
          destinationVideo={destination.destinationVideo}
        />

        {heroGalleryImages.length > 0 ? (
          <section
            className="border-b border-slate-100 bg-slate-50 px-6 py-5 sm:px-8"
            aria-labelledby="destination-photo-gallery"
          >
            <h2 id="destination-photo-gallery" className="text-sm font-bold text-ocean">
              Photo gallery
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {heroGalleryImages.map((src, i) => (
                <div
                  key={`${src}-${i}`}
                  className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm"
                >
                  <Image
                    src={src}
                    alt={`${destination.name} photo ${i + 1}`}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 50vw, 33vw"
                    unoptimized={src.includes("X-Amz-Signature")}
                  />
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {destination.packages[0] ? (
          <div className="border-b border-slate-100 bg-gradient-to-r from-sky-50 to-coral/5 px-6 py-5 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-sky-800">
                  Bookable itinerary
                </p>
                <p className="text-lg font-bold text-ocean">{destination.packages[0].title}</p>
                <p className="text-sm text-slate-600">
                  {destination.packages[0].duration}
                  {destination.packages[0].packagePrice
                    ? ` · from ₹${destination.packages[0].packagePrice.toLocaleString("en-IN")}`
                    : ""}
                </p>
              </div>
              <Link
                href={`/book/${destination.packages[0].slug}`}
                className="shrink-0 rounded-xl bg-coral px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-coral-hover"
              >
                View day-by-day plan →
              </Link>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 gap-8 p-8 lg:grid-cols-3">
          <DestinationAboutBlock>
            <h2 className="mb-3 text-xl font-bold text-ocean">About this destination</h2>
            {destination.description ? (
              <ExpandableDescription
                text={destination.description}
                html
                className="leading-relaxed text-slate-600"
              />
            ) : (
              <p className="leading-relaxed text-slate-600">
                Discover handpicked stays, signature experiences, and bookable itineraries for{" "}
                {destination.name}.
              </p>
            )}

            <DestinationBestMonths months={destination.bestTimeToVisit ?? []} />

            {destination.visaFree ? (
              <p className="mt-6 inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                Visa free for Indian passport holders
              </p>
            ) : null}

            {(destination.visaPolicy?.length || destination.passportPolicy?.length) ? (
              <div className="mt-8 grid gap-6 sm:grid-cols-2">
                {destination.visaPolicy?.length ? (
                  <div className="rounded-2xl border border-slate-100 bg-arctic p-4">
                    <h3 className="mb-2 text-sm font-bold text-ocean">Visa</h3>
                    <ul className="list-disc space-y-1 pl-4 text-sm text-slate-600">
                      {destination.visaPolicy.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {destination.passportPolicy?.length ? (
                  <div className="rounded-2xl border border-slate-100 bg-arctic p-4">
                    <h3 className="mb-2 text-sm font-bold text-ocean">Passport</h3>
                    <ul className="list-disc space-y-1 pl-4 text-sm text-slate-600">
                      {destination.passportPolicy.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            ) : null}

            {destination.majorAttractions?.length ? (
              <section className="mt-10">
                <h3 className="mb-4 text-lg font-bold text-ocean">Major attractions</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  {destination.majorAttractions.map((spot) => {
                    const attractionImage = mediaSrc(spot.image);
                    return (
                    <article
                      key={spot.name}
                      className="overflow-hidden rounded-2xl border border-slate-100 bg-arctic"
                    >
                      {attractionImage.startsWith("http") ? (
                        <div className="relative h-36 w-full">
                          <Image
                            src={attractionImage}
                            alt={spot.name}
                            fill
                            className="object-cover"
                            sizes="50vw"
                          />
                        </div>
                      ) : null}
                      <div className="p-4">
                        <h4 className="font-bold text-ocean">{spot.name}</h4>
                        {spot.desc ? <p className="mt-1 text-sm text-slate-600">{spot.desc}</p> : null}
                      </div>
                    </article>
                    );
                  })}
                </div>
              </section>
            ) : null}

            <DestinationPlaceRules
              dos={destination.placeRules?.dos ?? []}
              donts={destination.placeRules?.donts ?? []}
            />

            {destination.mustTryDishes?.length ? (
              <section className="mt-10">
                <h3 className="mb-3 text-lg font-bold text-ocean">Must-try dishes</h3>
                <ul className="space-y-2">
                  {destination.mustTryDishes.map((dish) => (
                    <li key={dish.name} className="rounded-xl border border-slate-100 bg-white px-4 py-3 text-sm">
                      <span className="font-semibold text-ocean">{dish.name}</span>
                      {dish.desc ? <span className="text-slate-600"> — {dish.desc}</span> : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {destination.dietaryFoodInfo ? (
              <section className="mt-8">
                <h3 className="mb-2 text-lg font-bold text-ocean">Food & dietary notes</h3>
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">
                  {destination.dietaryFoodInfo}
                </p>
              </section>
            ) : null}
          </DestinationAboutBlock>

          <aside className="space-y-4">
            <div className="rounded-2xl border border-slate-100 bg-ocean p-6 text-white shadow-xl shadow-ocean/20">
              <p className="text-xs font-bold tracking-wider text-sky-blue uppercase">Quick facts</p>
              <dl className="mt-4 space-y-3 text-sm">
                {destination.season ? (
                  <div>
                    <dt className="text-slate-400">Season</dt>
                    <dd className="font-semibold">{destination.season}</dd>
                  </div>
                ) : null}
                {destination.currency ? (
                  <div>
                    <dt className="text-slate-400">Currency</dt>
                    <dd className="font-semibold">{destination.currency}</dd>
                  </div>
                ) : null}
                {destination.averageDailyBudget ? (
                  <div>
                    <dt className="text-slate-400">Daily budget</dt>
                    <dd className="font-semibold">{destination.averageDailyBudget}</dd>
                  </div>
                ) : null}
                {destination.safetyIndex ? (
                  <div>
                    <dt className="text-slate-400">Safety</dt>
                    <dd className="font-semibold">{destination.safetyIndex}</dd>
                  </div>
                ) : null}
                {destination.powerPlugType ? (
                  <div>
                    <dt className="text-slate-400">Power & plugs</dt>
                    <dd className="font-semibold">{destination.powerPlugType}</dd>
                  </div>
                ) : null}
                {destination.spokenLanguages ? (
                  <div>
                    <dt className="text-slate-400">Languages</dt>
                    <dd className="font-semibold">{destination.spokenLanguages}</dd>
                  </div>
                ) : null}
                {destination.simConnectivity ? (
                  <div>
                    <dt className="text-slate-400">Connectivity</dt>
                    <dd className="font-semibold">{destination.simConnectivity}</dd>
                  </div>
                ) : null}
                {destination.localTransport?.length ? (
                  <div>
                    <dt className="text-slate-400">Getting around</dt>
                    <dd className="font-semibold">{destination.localTransport.join(" · ")}</dd>
                  </div>
                ) : null}
                {destination.airports?.length ? (
                  <div>
                    <dt className="text-slate-400">Airports</dt>
                    <dd className="font-semibold">
                      {destination.airports.map((a) => `${a.code} ${a.name}`.trim()).join("; ")}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </div>

            {destination.timezone ? <DestinationLocalTime timezone={destination.timezone} /> : null}

            {destination.currencyConversionCalculator && destination.currency ? (
              <DestinationCurrencyWidget currencyCode={destination.currency} />
            ) : null}

            {Object.keys(destination.emergencyNumbers ?? {}).length > 0 ? (
              <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-sky-blue">Emergency</p>
                <dl className="mt-2 space-y-2 text-sm">
                  {Object.entries(destination.emergencyNumbers).map(([label, phone]) => (
                    <div key={label} className="flex justify-between gap-2">
                      <dt className="text-slate-500">{label}</dt>
                      <dd className="font-semibold text-ocean">{phone}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}

            {destination.scamsToAvoid?.length ? (
              <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-coral">Avoid tourist traps</p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-600">
                  {destination.scamsToAvoid.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            {destination.packingEssentials?.length ? (
              <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-sky-blue">Pack this</p>
                <p className="mt-2 text-sm text-slate-600">{destination.packingEssentials.join(" · ")}</p>
              </div>
            ) : null}
          </aside>
        </div>
      </div>

      {destination.packages.length > 0 ? (
        <section className="mt-16">
          <h2 className="mb-2 text-2xl font-bold text-ocean">Itineraries & packages</h2>
          <p className="mb-8 text-slate-600">
            Pick a curated journey — review the day-by-day plan, customize, and book with our team.
          </p>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
            {destination.packages.map((pkg) => (
              <PackageCard key={pkg.slug} place={pkg} />
            ))}
          </div>
        </section>
      ) : null}

      {destination.mapPin ? (
        <DestinationMapEmbed
          lat={destination.mapPin.lat}
          lng={destination.mapPin.lng}
          zoom={destination.mapPin.zoom}
          title={destination.name}
        />
      ) : null}

      {bookableStays.length > 0 ? (
        <section className="mt-16">
          <h2 className="mb-6 text-2xl font-bold text-ocean">Hotels & resorts</h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {bookableStays.map((stay) => (
              <Link
                key={stay.slug}
                href={`/stays/${stay.slug}`}
                className="flex gap-4 rounded-2xl border border-slate-100 bg-white p-4 shadow-sm transition hover:border-sky-200 hover:shadow-md"
              >
                {stay.thumbnailImage ? (
                  <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl">
                    <Image
                      src={mediaSrc(stay.thumbnailImage)}
                      alt={stay.name}
                      fill
                      className="object-cover"
                      sizes="96px"
                      unoptimized={mediaSrc(stay.thumbnailImage).includes("X-Amz-Signature")}
                    />
                  </div>
                ) : null}
                <div className="min-w-0">
                  {stay.category ? (
                    <p className="text-xs font-semibold text-sky-blue">{stay.category}</p>
                  ) : null}
                  <h3 className="font-bold text-ocean">{stay.name}</h3>
                  {stay.place || stay.cityName ? (
                    <p className="text-xs text-slate-500">
                      {[stay.place, stay.cityName].filter(Boolean).join(" · ")}
                    </p>
                  ) : null}
                  {(stay.subCategory.length > 0 || stay.vibes.length > 0) ? (
                    <p className="text-xs text-slate-500">
                      {[...stay.subCategory, ...stay.vibes].join(" · ")}
                    </p>
                  ) : null}
                  {typeof stay.reviews === "number" ? (
                    <p className="mt-1 text-xs font-medium text-ocean">
                      Rating {stay.reviews.toFixed(1)}
                    </p>
                  ) : null}
                  {stay.tentativePriceFrom !== undefined ? (
                    <p className="mt-1 text-xs text-slate-600">
                      From ₹{stay.tentativePriceFrom.toLocaleString("en-IN")} / night
                    </p>
                  ) : null}
                  <p className="mt-2 text-xs font-semibold text-sky-800">View property →</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <DestinationLibraryStaysSection
        stays={destination.stays ?? []}
        propertyProfiles={bookableStays}
      />

      <DestinationExperiencesSection activities={destination.activities} />

      {blogLinks.length > 0 || extraItinerarySlugs.length > 0 ? (
        <section className="mt-16 rounded-2xl border border-slate-100 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-xl font-bold text-ocean">Related planning</h2>
          {extraItinerarySlugs.length > 0 ? (
            <div className="mb-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Itineraries
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {extraItinerarySlugs.map((slug) => (
                  <li key={slug}>
                    <Link
                      href={`/book/${slug}`}
                      className="inline-flex rounded-full border border-slate-200 px-4 py-2 text-sm font-medium text-ocean hover:border-coral"
                    >
                      View {slug.replace(/-/g, " ")} plan →
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {blogLinks.length > 0 ? (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Guides & stories
              </p>
              <ul className="mt-2 space-y-2">
                {blogLinks.map((url) => (
                  <li key={url}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-medium text-coral hover:underline"
                    >
                      {url.replace(/^https?:\/\//, "").slice(0, 80)}
                      {url.length > 88 ? "…" : ""}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      <DestinationImportantBanners notes={destination.importantNotes} />
    </>
  );
}
