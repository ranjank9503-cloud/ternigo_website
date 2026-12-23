export default function CrmPage({
  title,
  description,
  eyebrow,
  children,
  actions,
  hideHeader,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: React.ReactNode;
  hideHeader?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="w-full">
      {!hideHeader ? (
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          {eyebrow ? (
            <p className="mb-1 text-xs font-bold tracking-wide text-[var(--crm-ink-muted)] uppercase">
              {eyebrow}
            </p>
          ) : null}
          <h1
            className="font-display m-0 text-[28px] leading-9 font-bold text-[var(--crm-ink)]"
            style={{ textWrap: "balance" }}
          >
            {title}
          </h1>
          {description ? (
            <p className="crm-muted mt-1 mb-0 text-base leading-relaxed">{description}</p>
          ) : null}
        </div>
        {actions ? <div className="shrink-0">{actions}</div> : null}
      </header>
      ) : null}
      {children}
    </div>
  );
}