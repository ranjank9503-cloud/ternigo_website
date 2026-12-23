import { packageEditHref, packageListHref, type PackageEditorVersion } from "@/lib/adminPackageRoutes";
import type { CatalogPlace } from "@/lib/adminApi";
import Link from "next/link";

type Props = {
  version: PackageEditorVersion;
  place: CatalogPlace;
  placeIndex: number;
};

export default function PackageEditorVersionBanner({ version, place, placeIndex }: Props) {
  const other = version === "v1" ? "v2" : "v1";
  const otherLabel = other === "v2" ? "Open in v2 builder" : "Open in v1 classic";

  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
      <span className="text-slate-600">
        Editor: <span className="font-semibold text-ocean">{version === "v2" ? "v2" : "v1"}</span>
      </span>
      <div className="flex flex-wrap gap-3">
        <Link
          href={packageEditHref(place, placeIndex, other)}
          className="font-medium text-sky-800 hover:underline"
        >
          {otherLabel}
        </Link>
        <Link href={packageListHref(version)} className="text-slate-500 hover:text-sky-800 hover:underline">
          All packages
        </Link>
      </div>
    </div>
  );
}
