import { redirect } from "next/navigation";

type Props = {
  params: { editKey: string };
};

/** Legacy URLs `/admin/packages/:slug` → v1 editor */
export default function LegacyPackageEditRedirect({ params }: Props) {
  redirect(`/admin/packages/v1/${encodeURIComponent(params.editKey)}`);
}
