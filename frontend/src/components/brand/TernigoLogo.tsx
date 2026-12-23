import Image from "next/image";
import Link from "next/link";
import {
  TERNIGO_LOGO_FULL_LIGHT_SRC,
  TERNIGO_LOGO_FULL_SRC,
  TERNIGO_LOGO_ICON_SRC,
} from "@/lib/brandAssets";

type TernigoLogoProps = {
  variant?: "full" | "icon";
  /** Use white wordmark on dark backgrounds (footer). */
  onDark?: boolean;
  href?: string;
  className?: string;
  wrapperClassName?: string;
  priority?: boolean;
};

export default function TernigoLogo({
  variant = "full",
  onDark = false,
  href = "/",
  className = "",
  wrapperClassName = "",
  priority = false,
}: TernigoLogoProps) {
  const isFull = variant === "full";
  const src = isFull
    ? onDark
      ? TERNIGO_LOGO_FULL_LIGHT_SRC
      : TERNIGO_LOGO_FULL_SRC
    : TERNIGO_LOGO_ICON_SRC;
  const alt = isFull ? "Ternigo Trips" : "Ternigo";

  const image = (
    <Image
      src={src}
      alt={alt}
      width={isFull ? (onDark ? 240 : 220) : 40}
      height={isFull ? (onDark ? 48 : 56) : 40}
      priority={priority}
      className={
        isFull
          ? `h-11 w-auto object-contain object-left sm:h-[3.25rem] ${className}`
          : `h-10 w-10 object-contain ${className}`
      }
    />
  );

  if (href === "") {
    return <span className={`inline-flex shrink-0 items-center ${wrapperClassName}`}>{image}</span>;
  }

  return (
    <Link href={href} className={`inline-flex shrink-0 items-center ${wrapperClassName}`}>
      {image}
    </Link>
  );
}
