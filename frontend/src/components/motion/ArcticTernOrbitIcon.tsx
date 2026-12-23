type ArcticTernOrbitIconProps = {
  className?: string;
};

/**
 * Side-profile Arctic tern for orbiting the globe — long wings, black cap, forked tail.
 * Place at the end of `.tern-orbit-arm` with `rotate-90` so it flies tangent to the path.
 */
export default function ArcticTernOrbitIcon({ className = "" }: ArcticTernOrbitIconProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 96 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <path
        d="M14 26C6 22 2 18 1 14c8 3 14 7 18 12-3 1-6 1-9 0z"
        fill="white"
        className="motion-safe:animate-tern-wing-left"
        style={{ transformOrigin: "22px 24px" }}
      />
      <path
        d="M14 26C22 30 26 34 27 38c-8-3-14-7-18-12 3-1 6-1 9 0z"
        fill="#e0f2fe"
        className="motion-safe:animate-tern-wing-right"
        style={{ transformOrigin: "22px 24px" }}
      />
      <ellipse cx="22" cy="25" rx="7" ry="4" fill="white" />
      <path
        d="M18 23c-1.5-3.5-0.5-7 3.5-8.5 2.5-0.8 5 0 6.5 1.5-4 0.8-6.5 3.2-7.5 7z"
        fill="#0f172a"
      />
      <path d="M26 25c9 1.5 18 2.5 28 1-6.5 3-13 4.5-19.5 3.5-3-0.5-5.5-2-8.5-4.5z" fill="white" />
      <path
        d="M52 26c6 5 11 11 14 18-3.5-1.5-6.5-4-9-7-1.5-2.5-3-5.5-5-11z"
        fill="white"
        opacity="0.95"
        className="motion-safe:animate-tern-tail"
        style={{ transformOrigin: "52px 26px" }}
      />
      <path
        d="M54 25c4 6 6.5 13 6.5 21-2.5-3.5-4-7.5-4.5-12-0.5-4.5-1-8.5-2-9z"
        fill="#e0f2fe"
        opacity="0.9"
        className="motion-safe:animate-tern-tail-alt"
        style={{ transformOrigin: "54px 25px" }}
      />
      <circle cx="17.5" cy="22.5" r="1" fill="#0f172a" />
      <path d="M21 28.5c2 0.5 4 0.5 6 0" stroke="#0f172a" strokeWidth="0.6" strokeLinecap="round" />
    </svg>
  );
}
