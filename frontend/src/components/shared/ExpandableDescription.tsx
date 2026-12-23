"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  text: string;
  /** When true, renders HTML (e.g. property profile rich text). */
  html?: boolean;
  className?: string;
  buttonClassName?: string;
  lines?: number;
};

export default function ExpandableDescription({
  text,
  html = false,
  className = "text-sm leading-relaxed text-slate-600",
  buttonClassName = "mt-1.5 text-xs font-semibold text-ocean hover:underline",
  lines = 3,
}: Props) {
  const trimmed = text.trim();
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setExpanded(false);
  }, [trimmed]);

  useEffect(() => {
    const el = ref.current;
    if (!el || expanded) return;

    const measure = () => {
      setCanExpand(el.scrollHeight > el.clientHeight + 2);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [trimmed, expanded, html, lines]);

  if (!trimmed) return null;

  const clampClass =
    lines === 3
      ? "line-clamp-3"
      : lines === 2
        ? "line-clamp-2"
        : lines === 4
          ? "line-clamp-4"
          : "line-clamp-3";

  const htmlClass = html ? "rich-html" : "";
  const bodyClass = expanded ? `${className} ${htmlClass}`.trim() : `${className} ${clampClass} ${htmlClass}`.trim();

  return (
    <div>
      {html ? (
        <div ref={ref} className={bodyClass} dangerouslySetInnerHTML={{ __html: trimmed }} />
      ) : (
        <div ref={ref} className={`${bodyClass} whitespace-pre-line`}>
          {trimmed}
        </div>
      )}
      {canExpand || expanded ? (
        <button type="button" onClick={() => setExpanded((v) => !v)} className={buttonClassName}>
          {expanded ? "View less" : "View more"}
        </button>
      ) : null}
    </div>
  );
}
