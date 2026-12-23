import { formatTripDateRange } from "@/lib/itineraryDates";

type TripDatesBannerProps = {
  startDate: string;
  totalDays: number;
  destinationName: string;
};

export default function TripDatesBanner({
  startDate,
  totalDays,
  destinationName,
}: TripDatesBannerProps) {
  const range = formatTripDateRange(startDate, totalDays);

  return (
    <div className="motion-safe:animate-fade-in relative mb-8 overflow-hidden rounded-2xl border border-sky-blue/20 bg-gradient-to-r from-ocean via-ocean-light to-ocean p-6 text-white shadow-lg shadow-ocean/10">
      <div className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-coral/20 blur-2xl motion-safe:animate-pulse-soft" />
      <div className="pointer-events-none absolute -bottom-8 left-1/3 h-24 w-24 rounded-full bg-sky-blue/20 blur-2xl" />
      <div className="relative">
        <p className="text-xs font-bold tracking-widest text-sky-blue uppercase">Your travel dates</p>
        <p className="mt-1 text-2xl font-bold">{range ?? "Dates pending"}</p>
        <p className="mt-2 text-sm text-slate-300">
          {totalDays} days in {destinationName} · each day below is dated on your timeline
        </p>
      </div>
    </div>
  );
}
