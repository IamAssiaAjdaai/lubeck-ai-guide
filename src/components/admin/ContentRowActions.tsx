import { Archive, Eye, Pencil } from "lucide-react";
import Link from "next/link";

import { changePublicationAction } from "@/app/admin/(protected)/content-actions";
import { rowActionClass } from "@/components/admin/AdminListUi";
import { ConfirmSubmitButton } from "@/components/admin/ConfirmSubmitButton";

/**
 * Row actions shown only when the role allows them; the server action
 * re-checks the capability. No inline delete: drafts are deleted from
 * their own page, behind a confirmation.
 */
export function ContentRowActions({ entity, id, title, href, canEdit, canArchive, previewHref }: Readonly<{
  entity: "place" | "tour";
  id: number;
  title: string;
  href: string;
  canEdit: boolean;
  canArchive: boolean;
  previewHref?: string;
}>) {
  return (
    <>
      <Link aria-label={`${canEdit ? "Edit" : "Open"} ${title}`} className={rowActionClass} href={href}>
        {canEdit ? <Pencil aria-hidden="true" size={15} /> : <Eye aria-hidden="true" size={15} />}
        {canEdit ? "Edit" : "Open"}
      </Link>
      {previewHref ? (
        <Link aria-label={`Preview ${title} as a traveler`} className={rowActionClass} href={previewHref}>
          <Eye aria-hidden="true" size={15} /> Preview
        </Link>
      ) : null}
      {canArchive ? (
        <form action={changePublicationAction.bind(null, entity, id)}>
          <input name="publicationStatus" type="hidden" value="archived" />
          <ConfirmSubmitButton
            className={`${rowActionClass} text-rose-700 hover:bg-rose-50`}
            confirmation={`Archive “${title}”? It disappears from the app until it is returned to draft and published again.`}
          >
            <Archive aria-hidden="true" size={15} /> Archive{" "}<span className="sr-only">{title}</span>
          </ConfirmSubmitButton>
        </form>
      ) : null}
    </>
  );
}
