"use client";

import { useState } from "react";
import MediaGalleryModal from "@/components/booking/MediaGalleryModal";
import DestinationDetailHero from "@/components/destinations/detail/DestinationDetailHero";
import VirtualTourModal from "@/components/shared/VirtualTourModal";
import PropertyRoomGallery from "@/components/properties/PropertyRoomGallery";
import { normalizeVirtualTourUrl } from "@/lib/virtualTour";
import DestinationMapEmbed from "@/components/destinations/detail/DestinationMapEmbed";
import DestinationImportantBanners from "@/components/destinations/detail/DestinationImportantBanners";
import DestinationPlaceRules from "@/components/destinations/detail/DestinationPlaceRules";
import VideoWatchLink from "@/components/shared/VideoWatchLink";
import ExpandableDescription from "@/components/shared/ExpandableDescription";
import type { PropertyProfilePublic } from "@/lib/api";
import { mediaSrc } from "@/lib/media";
import { formatInr } from "@/lib/pricing";
import Image from "next/image";
import Link from "next/link";

type Props = {
  property: PropertyProfilePublic;
};

export default function PropertyDetailView({ property }: Props) {
  const [tourOpen, setTourOpen] = useState(false);
  const [roomGallery, setRoomGallery] = useState<{
    title: string;
    images: string[];
    initialIndex?: number;
  } | null>(null);
  const resolvedHeroImages = [
    ...property.heroImages,
    property.thumbnailImage,
  ]
    .map(mediaSrc)
    .filter((src) => src.startsWith("http"));
  const heroImage = resolvedHeroImages[0] || "/brand/ternigo-icon.png";
  const heroGalleryImages =
    resolvedHeroImages.length > 1 ? [...new Set(resolvedHeroImages)].slice(1) : [];
  const policy = property.destinationPolicy;
  const virtualTourUrl = normalizeVirtualTourUrl(property.virtualTourUrl);

  return (
    <>
      <nav className="mb-6 text-sm text-slate-500">
        <Link href="/destinations" className="hover:text-ocean">
          Destinations
        </Link>
        {policy ? (
          <>
            <span className="mx-2">/</span>
            <Link href={`/destinations/${policy.destinationSlug}`} className="hover:text-ocean">
              {policy.destinationName}
            </Link>
          </>
        ) : null}
        <span className="mx-2">/</span>
        <span className="text-slate-700">{property.name}</span>
      </nav>

      <DestinationDetailHero
        name={property.name}
        destinationType={property.category || "Stay"}
        vibes={[...property.subCategory, ...property.vibes]}
        heroImage={heroImage}
        destinationVideo={property.propertyVideo}
      />

      {heroGalleryImages.length > 0 ? (
        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
          <h2 className="text-sm font-bold text-ocean">Property gallery</h2>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {heroGalleryImages.map((src, i) => (
              <div
                key={`${src}-${i}`}
                className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50"
              >
                <Image
                  src={src}
                  alt={`${property.name} photo ${i + 2}`}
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

      {[property.place, property.cityName].some(Boolean) ? (
        <p className="mt-6 text-sm text-slate-600">
          {[property.place, property.cityName].filter(Boolean).join(" · ")}
        </p>
      ) : null}

      <div className="mt-8 flex flex-wrap items-center gap-4">
        {virtualTourUrl ? (
          <button
            type="button"
            onClick={() => setTourOpen(true)}
            className="rounded-full bg-ocean px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-ocean/90"
          >
            360° virtual tour
          </button>
        ) : null}
        {typeof property.reviews === "number" ? (
          <p className="rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-ocean shadow-sm">
            Guest rating {property.reviews.toFixed(1)}
          </p>
        ) : null}
        {property.tentativePriceFrom !== undefined ? (
          <p className="text-sm text-slate-600">
            From <span className="font-semibold text-ocean">{formatInr(property.tentativePriceFrom)}</span>{" "}
            / night / couple
          </p>
        ) : null}
        {property.specialOffers ? (
          <p className="rounded-full bg-coral/10 px-4 py-1.5 text-sm font-medium text-coral">
            {property.specialOffers}
          </p>
        ) : null}
      </div>

      {property.travellerStories.length > 0 ? (
        <section className="mt-10">
          <h2 className="mb-3 text-xl font-bold text-ocean">Traveller stories</h2>
          <ul className="space-y-2">
            {property.travellerStories.map((url) => (
              <li key={url}>
                <VideoWatchLink url={url} label="Watch traveller story" />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {property.description ? (
        <section className="mt-10 max-w-3xl">
          <ExpandableDescription
            text={property.description}
            html
            className="prose prose-slate max-w-none text-sm leading-relaxed text-slate-600"
          />
        </section>
      ) : null}

      {property.roomTypes.length > 0 ? (
        <section className="mt-14">
          <h2 className="mb-6 text-2xl font-bold text-ocean">Rooms & suites</h2>
          <div className="space-y-8">
            {property.roomTypes.map((room, roomIndex) => (
              <article
                key={`${room.name}-${roomIndex}`}
                className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm"
              >
                <div className="grid gap-0 md:grid-cols-2">
                  {room.images.length > 0 ? (
                    <PropertyRoomGallery
                      roomName={room.name}
                      images={room.images}
                      onOpenGallery={(title, images, initialIndex) =>
                        setRoomGallery({ title, images, initialIndex })
                      }
                    />
                  ) : null}
                  <div className="p-6">
                    <h3 className="text-xl font-bold text-ocean">{room.name}</h3>
                    {room.description ? (
                      <ExpandableDescription
                        text={room.description}
                        className="mt-2 text-sm leading-relaxed text-slate-600"
                      />
                    ) : null}
                    {room.video ? (
                      <p className="mt-2">
                        <VideoWatchLink url={room.video} label="Room walkthrough video" />
                      </p>
                    ) : null}
                    {room.tentativePrice !== undefined ? (
                      <p className="mt-1 text-sm text-slate-600">
                        {formatInr(room.tentativePrice)} / night / couple
                      </p>
                    ) : null}
                    {room.mealPlans.length ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {room.mealPlans.map((plan) => (
                          <span
                            key={plan}
                            className="rounded-full border border-forest/20 bg-forest/5 px-3 py-1 text-xs font-medium text-forest"
                          >
                            {plan}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {room.amenities.length ? (
                      <ul className="mt-4 flex flex-wrap gap-2">
                        {room.amenities.map((item) => (
                          <li
                            key={item}
                            className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600"
                          >
                            {item}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {property.inclusions.length || property.exclusions?.length || property.addOns.length ? (
        <section className="mt-14 grid gap-8 md:grid-cols-2">
          {property.inclusions.length ? (
            <div>
              <h2 className="mb-4 text-xl font-bold text-ocean">Inclusions</h2>
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
                {property.inclusions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {property.exclusions?.length ? (
            <div>
              <h2 className="mb-4 text-xl font-bold text-ocean">Exclusions</h2>
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
                {property.exclusions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {property.addOns.length ? (
            <div>
              <h2 className="mb-4 text-xl font-bold text-ocean">Add-ons</h2>
              <ul className="space-y-2 text-sm text-slate-600">
                {property.addOns.map((addon) => (
                  <li key={addon.item} className="flex justify-between gap-4">
                    <span>{addon.item}</span>
                    <span className="font-medium text-ocean">{formatInr(addon.price)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}

      {property.facilities.length ? (
        <section className="mt-14">
          <h2 className="mb-4 text-2xl font-bold text-ocean">Facilities</h2>
          <ul className="flex flex-wrap gap-2">
            {property.facilities.map((item) => (
              <li key={item} className="rounded-full border border-slate-200 px-4 py-1.5 text-sm">
                {item}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {property.activities.length > 0 ? (
        <section className="mt-14">
          <h2 className="mb-4 text-2xl font-bold text-ocean">On-site activities</h2>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-100 bg-white">
            {property.activities.map((activity) => (
              <li
                key={`${activity.name}-${activity.type}`}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <span className="font-medium text-ocean">{activity.name}</span>
                {activity.type ? (
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
                    {activity.type}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {property.attractionsNearby.length > 0 ? (
        <section className="mt-14">
          <h2 className="mb-4 text-2xl font-bold text-ocean">Nearby attractions</h2>
          <ul className="space-y-2">
            {property.attractionsNearby.map((spot) => (
              <li
                key={`${spot.name}-${spot.distance}`}
                className="flex justify-between gap-4 rounded-xl border border-slate-100 bg-white px-4 py-3 text-sm"
              >
                <span className="font-medium text-ocean">{spot.name}</span>
                {spot.distance ? (
                  <span className="shrink-0 text-slate-500">{spot.distance}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {(property.transferDetails.length || property.nearestAirport) ? (
        <section className="mt-14">
          <h2 className="mb-4 text-2xl font-bold text-ocean">Getting here</h2>
          {property.nearestAirport ? (
            <p className="text-sm text-slate-600">
              Nearest airport: <strong>{property.nearestAirport}</strong>
            </p>
          ) : null}
          {property.transferDetails.length ? (
            <ul className="mt-3 space-y-2 text-sm text-slate-600">
              {property.transferDetails.map((transfer) => (
                <li key={`${transfer.type}-${transfer.duration}`}>
                  {transfer.type}
                  {transfer.duration ? ` — ${transfer.duration}` : ""}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {property.mapLocation ? (
        <DestinationMapEmbed
          lat={property.mapLocation.lat}
          lng={property.mapLocation.lng}
          title={property.name}
        />
      ) : null}

      {property.bestTimeToVisit.length ? (
        <section className="mt-14">
          <h2 className="mb-2 text-xl font-bold text-ocean">Best time to visit</h2>
          <p className="text-sm text-slate-600">{property.bestTimeToVisit.join(", ")}</p>
        </section>
      ) : null}

      {Object.keys(property.propertyPolicy).length || property.houseRules.length ? (
        <section className="mt-14 rounded-2xl border border-slate-100 bg-white p-6">
          <h2 className="mb-4 text-xl font-bold text-ocean">Property policies</h2>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {property.propertyPolicy.checkIn ? (
              <>
                <dt className="text-slate-500">Check-in</dt>
                <dd>{property.propertyPolicy.checkIn}</dd>
              </>
            ) : null}
            {property.propertyPolicy.checkOut ? (
              <>
                <dt className="text-slate-500">Check-out</dt>
                <dd>{property.propertyPolicy.checkOut}</dd>
              </>
            ) : null}
            {property.propertyPolicy.cancellation ? (
              <>
                <dt className="text-slate-500">Cancellation</dt>
                <dd>{property.propertyPolicy.cancellation}</dd>
              </>
            ) : null}
            {property.propertyPolicy.children ? (
              <>
                <dt className="text-slate-500">Children</dt>
                <dd>{property.propertyPolicy.children}</dd>
              </>
            ) : null}
            {property.propertyPolicy.pets ? (
              <>
                <dt className="text-slate-500">Pets</dt>
                <dd>{property.propertyPolicy.pets}</dd>
              </>
            ) : null}
          </dl>
          {property.propertyPolicy.notes ? (
            <p className="mt-4 whitespace-pre-line text-sm text-slate-600">
              {property.propertyPolicy.notes}
            </p>
          ) : null}
          {property.houseRules.length ? (
            <ul className="mt-4 list-disc pl-5 text-sm text-slate-600">
              {property.houseRules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {policy?.importantNotes?.length ? (
        <DestinationImportantBanners notes={policy.importantNotes} />
      ) : null}

      {policy ? (
        <section className="mt-14">
          <h2 className="mb-6 text-2xl font-bold text-ocean">
            {policy.destinationName} — travel essentials
          </h2>
          {(policy.visaPolicy.length || policy.passportPolicy.length) ? (
            <div className="mb-8 grid gap-6 md:grid-cols-2">
              {policy.visaPolicy.length ? (
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
                    Visa
                  </h3>
                  <ul className="mt-2 list-disc pl-5 text-sm text-slate-600">
                    {policy.visaPolicy.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {policy.passportPolicy.length ? (
                <div>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
                    Passport
                  </h3>
                  <ul className="mt-2 list-disc pl-5 text-sm text-slate-600">
                    {policy.passportPolicy.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          ) : null}
          <DestinationPlaceRules
            dos={policy.travellerConduct.dos}
            donts={policy.travellerConduct.donts}
          />
        </section>
      ) : null}

      <VirtualTourModal
        title={property.name}
        tourUrl={virtualTourUrl ?? ""}
        open={tourOpen}
        onClose={() => setTourOpen(false)}
      />

      <MediaGalleryModal
        title={roomGallery?.title ?? "Room photos"}
        images={roomGallery?.images ?? []}
        initialIndex={roomGallery?.initialIndex ?? 0}
        open={Boolean(roomGallery)}
        onClose={() => setRoomGallery(null)}
      />
    </>
  );
}
