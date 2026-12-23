import { parseTripIncludes } from "@/lib/tripIncludes";
import { isRichHtml } from "@/lib/richText";

type Props = {
  text: string;
  className?: string;
  listClassName?: string;
  itemClassName?: string;
};

export default function TripIncludesList({
  text,
  className,
  listClassName,
  itemClassName,
}: Props) {
  const trimmed = text.trim();
  if (!trimmed) return null;

  if (isRichHtml(trimmed)) {
    return (
      <div
        className={`rich-html text-sm leading-relaxed text-stone-700 ${className ?? ""}`}
        dangerouslySetInnerHTML={{ __html: trimmed }}
      />
    );
  }

  const items = parseTripIncludes(trimmed);
  if (!items.length) return null;

  if (items.length === 1) {
    return <p className={className}>{items[0]}</p>;
  }

  return (
    <ul className={`list-disc space-y-1.5 pl-5 ${listClassName ?? className ?? ""}`}>
      {items.map((item, index) => (
        <li key={index} className={itemClassName ?? className}>
          {item}
        </li>
      ))}
    </ul>
  );
}
