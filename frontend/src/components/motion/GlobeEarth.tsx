type GlobeEarthProps = {
  className?: string;
};

export default function GlobeEarth({ className = "" }: GlobeEarthProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 200 200"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden
    >
      <defs>
        <radialGradient id="ternigo-globe-shine" cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#0ea5e9" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="1" />
        </radialGradient>
        <linearGradient id="ternigo-globe-land" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#059669" stopOpacity="0.35" />
        </linearGradient>
        <clipPath id="ternigo-globe-clip">
          <circle cx="100" cy="100" r="88" />
        </clipPath>
      </defs>

      <circle cx="100" cy="100" r="92" fill="url(#ternigo-globe-shine)" />
      <circle cx="100" cy="100" r="92" stroke="rgb(14 165 233 / 0.35)" strokeWidth="1.5" />

      <g clipPath="url(#ternigo-globe-clip)" opacity="0.85">
        <ellipse cx="100" cy="100" rx="88" ry="22" stroke="white" strokeOpacity="0.12" strokeWidth="1" />
        <ellipse cx="100" cy="72" rx="70" ry="16" stroke="white" strokeOpacity="0.1" strokeWidth="1" />
        <ellipse cx="100" cy="128" rx="70" ry="16" stroke="white" strokeOpacity="0.1" strokeWidth="1" />
        <path
          d="M12 100c24-18 52-28 88-28s64 10 88 28c-24 18-52 28-88 28s-64-10-88-28z"
          stroke="white"
          strokeOpacity="0.14"
          strokeWidth="1"
        />
        <path
          d="M100 12c10 28 10 148 0 176M52 28c-8 48-8 96 0 144M148 28c8 48 8 96 0 144"
          stroke="white"
          strokeOpacity="0.08"
          strokeWidth="1"
        />
        <circle cx="78" cy="88" r="22" fill="url(#ternigo-globe-land)" />
        <circle cx="118" cy="72" r="14" fill="url(#ternigo-globe-land)" opacity="0.9" />
        <circle cx="62" cy="118" r="18" fill="url(#ternigo-globe-land)" opacity="0.85" />
      </g>

      <circle cx="72" cy="64" r="28" fill="white" fillOpacity="0.06" />
    </svg>
  );
}
