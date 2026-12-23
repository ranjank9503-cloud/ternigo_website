type Props = {
  dos: string[];
  donts: string[];
};

export default function DestinationPlaceRules({ dos, donts }: Props) {
  if (!dos.length && !donts.length) return null;

  return (
    <section className="mt-10">
      <h3 className="mb-4 text-lg font-bold text-ocean">Local rules & etiquette</h3>
      <div className="grid gap-6 sm:grid-cols-2">
        {dos.length > 0 ? (
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-5">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-800">Do</p>
            <ul className="space-y-2 text-sm text-slate-700">
              {dos.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="text-emerald-600">✓</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {donts.length > 0 ? (
          <div className="rounded-2xl border border-red-100 bg-red-50/40 p-5">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-red-800">Don&apos;t</p>
            <ul className="space-y-2 text-sm text-slate-700">
              {donts.map((item) => (
                <li key={item} className="flex gap-2">
                  <span className="text-red-600">✕</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
