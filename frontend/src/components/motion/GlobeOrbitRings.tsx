type GlobeOrbitRingsProps = {
  className?: string;
};

/** Tilted elliptical rings around the globe (loader mockup). */
export default function GlobeOrbitRings({ className = "" }: GlobeOrbitRingsProps) {
  return (
    <div
      className={`pointer-events-none absolute inset-0 ${className}`}
      style={{ transform: "rotate(16deg) scaleY(0.44)" }}
      aria-hidden
    >
      <div className="absolute inset-0 rounded-full border border-sky-400/35" />
      <div className="absolute inset-[10%] rounded-full border border-sky-500/25" />
      <div className="absolute inset-[20%] rounded-full border border-sky-400/20" />
    </div>
  );
}
