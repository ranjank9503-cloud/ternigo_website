type Props = {
  notes: string[];
};

export default function DestinationImportantBanners({ notes }: Props) {
  const items = notes.map((n) => n.trim()).filter(Boolean);
  if (!items.length) return null;

  return (
    <section className="mt-16 rounded-3xl border border-amber-200 bg-amber-50/80 p-6 sm:p-8">
      <h2 className="mb-4 text-2xl font-bold text-amber-950">Important to know</h2>
      <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-amber-950/90">
        {items.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
    </section>
  );
}
