import { ShieldX } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AdminLogoutButton } from "@/components/admin/AdminLogoutButton";
import { getAdminAccessOutcome } from "@/lib/admin/authorization.server";
import { getBetterAuthEnvironment } from "@/lib/auth/env";
import { isPartnerSession } from "@/lib/partners/access.server";

export const metadata = { title: "Access denied | CITYWALK" };

export default async function AdminUnauthorizedPage({
  searchParams,
}: Readonly<{
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  const { reason } = await searchParams;
  const access = await getAdminAccessOutcome();

  if (access.kind === "unauthenticated") {
    redirect("/admin/login");
  }

  if (access.kind === "forbidden" && (await isPartnerSession())) redirect("/partner");

  const refusal =
    reason === "scope" || reason === "capability" ? reason : undefined;

  if (access.kind === "authorized" && !refusal) {
    redirect("/admin");
  }

  const scopeRefusal = access.kind === "authorized" && refusal === "scope";

  return (
    <main className="grid min-h-screen place-items-center bg-[#f6f7fb] px-4 py-10">
      <section className="surface-card w-full max-w-md p-8 text-center shadow-sm">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-red-50 text-red-700">
          <ShieldX aria-hidden="true" size={25} />
        </span>
        <p className="mt-5 text-sm font-bold text-red-700">403 Forbidden</p>
        <h1 className="mt-2 text-2xl font-extrabold">
          {scopeRefusal ? "City access required" : access.kind === "authorized" ? "Your role can’t open this page" : "Staff access required"}
        </h1>
        <p className="mt-3 text-sm leading-6 text-text-secondary">
          {scopeRefusal
            ? "That record belongs to a city outside the cities assigned to your staff account. Ask an administrator to add the city if you need to work on it."
            : access.kind === "authorized"
              ? "Your staff role does not include this section or action. Ask an administrator if you need it."
              : "This signed-in account does not have an active CITYWALK staff membership."}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {access.kind === "authorized" ? (
            <Link className="button-primary" href="/admin">
              Back to Admin
            </Link>
          ) : null}
          {/* Absolute: on the admin address "/" is the console, not the website. */}
          <a className="button-secondary" href={getBetterAuthEnvironment().baseURL}>
            Return to CITYWALK
          </a>
          <AdminLogoutButton />
        </div>
      </section>
    </main>
  );
}
