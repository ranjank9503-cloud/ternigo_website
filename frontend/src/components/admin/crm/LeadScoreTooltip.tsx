"use client";

import type { DealRecord, LeadScoreExplanation } from "@/lib/adminCrmApi";
import { explainLeadScoreForDealClient } from "@/lib/leadScoreExplain";
import { LEAD_COMBO_LABELS, LEAD_TIER_LABELS } from "@/lib/leadScore";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

const TOOLTIP_GAP = 8;
/** Rough height before first paint; refined after measure. */
const TOOLTIP_ESTIMATE_PX = 300;
/** Stay below fixed admin header / filters. */
const VIEWPORT_TOP_SAFE_PX = 88;

type ResolvedPlacement = "above" | "below";

type Props = {
  explanation?: LeadScoreExplanation | null;
  deal?: Partial<DealRecord>;
  storedFinal?: number | null;
  children: React.ReactNode;
  placement?: "above" | "below" | "auto";
};

function TooltipBody({
  explanation,
  storedFinal,
}: {
  explanation: LeadScoreExplanation;
  storedFinal?: number | null;
}) {
  const stale =
    storedFinal != null &&
    explanation.finalScore != null &&
    storedFinal !== explanation.finalScore;

  return (
    <>
      <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Score breakdown</p>
      <ul className="mt-2 space-y-1 text-[11px] text-slate-700">
        {explanation.factors.map((f) => (
          <li key={f.key} className="flex justify-between gap-3">
            <span className="min-w-0">{f.label}</span>
            <span className="shrink-0 font-semibold text-slate-900">+{f.points}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
        Base total: <span className="font-semibold text-slate-900">{explanation.baseScore}</span>
      </p>
      {explanation.comboNote ? (
        <p className="mt-1 text-[11px] leading-snug text-slate-600">{explanation.comboNote}</p>
      ) : null}
      {explanation.comboFlag && explanation.comboFlag !== "STANDARD_ADDITIVE" ? (
        <p className="mt-1 text-[10px] font-medium text-amber-800">
          {LEAD_COMBO_LABELS[explanation.comboFlag] ?? explanation.comboFlag}
        </p>
      ) : null}
      <p className="mt-2 text-[11px] text-slate-700">
        Final: <span className="font-bold text-slate-900">{explanation.finalScore}</span>
        {" · "}
        {LEAD_TIER_LABELS[explanation.tier] ?? explanation.tierLabel ?? explanation.tier}
      </p>
      {stale ? (
        <p className="mt-1 text-[10px] text-amber-700">
          Stored score {storedFinal} — edit lead details to refresh if trip data changed.
        </p>
      ) : null}
      <p className="mt-2 text-[10px] text-slate-400">
        Budget defaults to ₹50k–85k when not captured.
      </p>
    </>
  );
}

function resolvePlacement(
  anchorRect: DOMRect,
  preferred: "above" | "below" | "auto",
  panelHeight: number,
): ResolvedPlacement {
  const spaceAbove = anchorRect.top - VIEWPORT_TOP_SAFE_PX;
  const spaceBelow = window.innerHeight - anchorRect.bottom - TOOLTIP_GAP;

  if (preferred === "below") {
    if (spaceBelow >= panelHeight || spaceBelow >= spaceAbove) return "below";
    return "above";
  }
  if (preferred === "above") {
    if (spaceAbove >= panelHeight || spaceAbove >= spaceBelow) return "above";
    return "below";
  }
  // auto: prefer below in tables; flip when clipped
  if (spaceBelow >= panelHeight) return "below";
  if (spaceAbove >= panelHeight) return "above";
  return spaceBelow >= spaceAbove ? "below" : "above";
}

export default function LeadScoreTooltip({
  explanation: explanationProp,
  deal,
  storedFinal,
  children,
  placement = "auto",
}: Props) {
  const tooltipId = useId();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0 });
  const [resolvedPlacement, setResolvedPlacement] = useState<ResolvedPlacement>("below");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const explanation = useMemo(() => {
    if (explanationProp) return explanationProp;
    if (deal) {
      try {
        return explainLeadScoreForDealClient(deal);
      } catch {
        return null;
      }
    }
    return null;
  }, [explanationProp, deal]);

  const positionPanel = useCallback(() => {
    const el = anchorRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const panelHeight = panelRef.current?.offsetHeight ?? TOOLTIP_ESTIMATE_PX;
    const side = resolvePlacement(r, placement, panelHeight);
    const left = Math.min(Math.max(8, r.left), window.innerWidth - 288 - 8);

    setResolvedPlacement(side);
    if (side === "below") {
      setCoords({ top: r.bottom + TOOLTIP_GAP, left });
    } else {
      setCoords({ top: r.top - TOOLTIP_GAP, left });
    }
  }, [placement]);

  const show = useCallback(() => {
    if (!explanation) return;
    setOpen(true);
  }, [explanation]);

  const hide = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    positionPanel();
    const raf = requestAnimationFrame(() => positionPanel());
    const onScroll = () => positionPanel();
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onScroll);
    };
  }, [open, positionPanel]);

  if (!explanation) {
    return <>{children}</>;
  }

  const panelStyle: React.CSSProperties =
    resolvedPlacement === "below"
      ? { top: coords.top, left: coords.left }
      : { top: coords.top, left: coords.left, transform: "translateY(-100%)" };

  const panel =
    open && mounted ? (
      <div
        ref={panelRef}
        id={tooltipId}
        role="tooltip"
        className="pointer-events-none fixed z-[9999] w-72 max-w-[calc(100vw-16px)] rounded-xl border border-slate-200 bg-white p-3 text-left shadow-xl"
        style={panelStyle}
      >
        <TooltipBody explanation={explanation} storedFinal={storedFinal} />
      </div>
    ) : null;

  return (
    <>
      <span
        ref={anchorRef}
        className="inline-block cursor-help"
        tabIndex={0}
        aria-describedby={open ? tooltipId : undefined}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
      >
        {children}
      </span>
      {mounted && panel ? createPortal(panel, document.body) : null}
    </>
  );
}
