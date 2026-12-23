type ArcticTernIconProps = {
  className?: string;
  /** Slightly larger wings for the flight overlay */
  variant?: "mark" | "flight";
};

/**
 * Stylised Arctic tern in flight — white body, dark cap, forked tail.
 */
export default function ArcticTernIcon({ className = "", variant = "mark" }: ArcticTernIconProps) {
  const wingSpan = variant === "flight" ? 1 : 0.92;

  return (
    <svg
      className={className}
      viewBox="0 0 160 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <g className="tern-wing-left origin-[52px_32px]" style={{ transform: `scale(${wingSpan})` }}>
        <path
          d="M52 32C28 18 8 8 2 6c14 6 28 14 38 22-6 2-12 3-18 4z"
          fill="currentColor"
          className="text-white/95 motion-safe:animate-tern-wing-left"
        />
      </g>
      <g className="tern-wing-right origin-[52px_32px]" style={{ transform: `scale(${wingSpan})` }}>
        <path
          d="M52 32C76 18 96 8 102 6c-14 6-28 14-38 22 6 2 12 3 18 4z"
          fill="currentColor"
          className="text-sky-100 motion-safe:animate-tern-wing-right"
        />
      </g>
      <ellipse cx="54" cy="33" rx="9" ry="5" fill="currentColor" className="text-white" />
      <path
        d="M48 30c-2-4-1-9 4-11 3-1 6 0 8 2-5 1-8 4-9 9z"
        fill="currentColor"
        className="text-ocean"
      />
      <path d="M58 33c10 2 22 4 34 2-8 4-16 6-24 5-4-1-7-3-10-7z" fill="currentColor" className="text-white/90" />
      <path
        d="M86 34c8 6 14 14 18 22-4-2-8-5-11-9-2-4-4-9-7-13z"
        fill="currentColor"
        className="text-white/85 motion-safe:animate-tern-tail"
      />
      <path
        d="M90 33c6 8 10 18 10 28-3-4-5-9-6-14-1-5-2-10-4-14z"
        fill="currentColor"
        className="text-sky-100/90 motion-safe:animate-tern-tail-alt"
      />
      <circle cx="46" cy="29" r="1.2" fill="currentColor" className="text-ocean" />
    </svg>
  );
}
