/** Shared loading UI for CRM staff screens (slow API feeds). */

export function CrmSpinner({
  size = "md",
  className = "",
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <span
      className={`crm-spinner crm-spinner--${size} ${className}`.trim()}
      role="status"
      aria-hidden={className.includes("inline") ? undefined : true}
      aria-label={className.includes("inline") ? "Loading" : undefined}
    />
  );
}

export function CrmLoadingState({
  message = "Loading…",
  className = "",
}: {
  message?: string;
  className?: string;
}) {
  return (
    <div
      className={`crm-loading-state ${className}`.trim()}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <CrmSpinner size="lg" />
      <p className="crm-muted m-0 text-sm font-medium">{message}</p>
    </div>
  );
}

export function CrmStatCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="crm-card flex flex-col gap-3 px-5 py-4">
          <div className="crm-skeleton h-4 w-24 rounded-md" />
          <div className="crm-skeleton h-9 w-16 rounded-md" />
        </div>
      ))}
    </div>
  );
}

export function CrmTableRowsSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="crm-card overflow-hidden px-4 py-3" aria-hidden>
      <div className="crm-skeleton mb-4 h-10 w-full max-w-md rounded-md" />
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="flex items-center gap-4 border-t border-[var(--crm-line)] py-3 first:border-t-0"
        >
          <div className="crm-skeleton h-4 w-4 shrink-0 rounded" />
          <div className="crm-skeleton h-4 flex-1 max-w-[200px] rounded-md" />
          <div className="crm-skeleton hidden h-4 w-24 rounded-md sm:block" />
          <div className="crm-skeleton hidden h-4 w-20 rounded-md md:block" />
          <div className="crm-skeleton h-6 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function CrmBoardColumnsSkeleton({ columns = 5 }: { columns?: number }) {
  return (
    <div className="flex gap-4 overflow-x-auto pb-2" aria-hidden>
      {Array.from({ length: columns }, (_, i) => (
        <div
          key={i}
          className="crm-card flex min-h-[320px] min-w-[240px] flex-1 flex-col gap-3 px-3 py-4"
        >
          <div className="crm-skeleton h-5 w-28 rounded-md" />
          <div className="crm-skeleton h-16 w-full rounded-xl" />
          <div className="crm-skeleton h-16 w-full rounded-xl" />
          <div className="crm-skeleton h-16 w-full rounded-xl opacity-70" />
        </div>
      ))}
    </div>
  );
}

export function CrmDetailSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]" aria-hidden>
      <div className="space-y-6">
        <div className="crm-card space-y-4 p-5">
          <div className="crm-skeleton h-7 w-48 rounded-md" />
          <div className="crm-skeleton h-4 w-64 rounded-md" />
          <div className="flex gap-2">
            <div className="crm-skeleton h-8 w-24 rounded-full" />
            <div className="crm-skeleton h-8 w-32 rounded-full" />
          </div>
        </div>
        <div className="crm-card space-y-3 p-5">
          <div className="crm-skeleton h-5 w-36 rounded-md" />
          <div className="crm-skeleton h-24 w-full rounded-xl" />
        </div>
      </div>
      <aside className="space-y-4">
        <div className="crm-skeleton h-40 w-full rounded-xl" />
        <div className="crm-skeleton h-28 w-full rounded-xl" />
      </aside>
    </div>
  );
}

export function CrmProfileHeaderSkeleton() {
  return (
    <div className="crm-card space-y-4 p-6" aria-hidden>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="crm-skeleton h-8 w-56 rounded-md" />
          <div className="crm-skeleton h-4 w-40 rounded-md" />
        </div>
        <div className="crm-skeleton h-9 w-32 rounded-full" />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="crm-skeleton h-14 rounded-xl" />
        <div className="crm-skeleton h-14 rounded-xl" />
        <div className="crm-skeleton h-14 rounded-xl" />
      </div>
    </div>
  );
}