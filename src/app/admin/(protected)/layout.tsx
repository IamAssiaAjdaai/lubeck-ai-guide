import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { AdminShell } from "@/components/admin/AdminShell";
import { getAdminAccessOutcome } from "@/lib/admin/authorization.server";
import { isPartnerSession } from "@/lib/partners/access.server";
import { countAwaitingReview } from "@/lib/admin/content/publishingQueue.server";

export default async function ProtectedAdminLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const access = await getAdminAccessOutcome();

  if (access.kind === "unauthenticated") {
    redirect("/admin/login");
  }

  if (access.kind === "forbidden") {
    if (await isPartnerSession()) redirect("/partner");
    redirect("/admin/unauthorized");
  }

  // A badge is a hint only: never let the count break the Admin shell.
  const reviewCount = await countAwaitingReview(access.context.staff).catch(() => null);

  return <AdminShell context={access.context} reviewCount={reviewCount}>{children}</AdminShell>;
}
