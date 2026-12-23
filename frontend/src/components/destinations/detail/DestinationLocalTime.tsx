"use client";

import { useEffect, useState } from "react";

type Props = {
  timezone: string;
  label?: string;
};

export default function DestinationLocalTime({ timezone, label = "Local time" }: Props) {
  const [time, setTime] = useState("");

  useEffect(() => {
    function tick() {
      try {
        setTime(
          new Intl.DateTimeFormat("en-IN", {
            timeZone: timezone,
            weekday: "short",
            hour: "numeric",
            minute: "2-digit",
            hour12: true,
          }).format(new Date()),
        );
      } catch {
        setTime("");
      }
    }
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, [timezone]);

  if (!time) return null;

  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wider text-sky-blue">{label}</p>
      <p className="mt-1 text-lg font-bold text-ocean">{time}</p>
      <p className="text-xs text-slate-500">{timezone}</p>
    </div>
  );
}
