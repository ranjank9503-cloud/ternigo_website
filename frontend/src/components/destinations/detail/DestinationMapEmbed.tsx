type Props = {
  lat: number;
  lng: number;
  zoom?: number;
  title: string;
};

export default function DestinationMapEmbed({ lat, lng, zoom = 10, title }: Props) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const embed = `https://maps.google.com/maps?q=${lat},${lng}&z=${zoom}&output=embed`;

  return (
    <section className="mt-16">
      <h2 className="mb-4 text-2xl font-bold text-ocean">On the map</h2>
      <div className="overflow-hidden rounded-2xl border border-slate-100 shadow-sm">
        <iframe
          title={`Map of ${title}`}
          src={embed}
          className="h-80 w-full border-0"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </section>
  );
}
