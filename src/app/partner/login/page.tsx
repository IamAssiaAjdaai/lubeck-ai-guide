import { Store } from "lucide-react";
import { redirect } from "next/navigation";

import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { AdminLogoutButton } from "@/components/admin/AdminLogoutButton";
import { AdminAuthorizationError } from "@/lib/admin/authorization.server";
import { requirePartner } from "@/lib/partners/access.server";

export const metadata = {
  title: "Partner sign in | CITYWALK",
  robots: { index: false, follow: false },
};

export default async function PartnerLoginPage() {
  const access = await partnerAccess();
  if (access === "partner") redirect("/partner");

  return (
    <main className="grid min-h-screen place-items-center bg-[#f6f7fb] px-4 py-10">
      <section className="w-full max-w-md rounded-3xl border border-border bg-white p-6 shadow-[0_24px_70px_rgba(23,23,23,0.08)] sm:p-9">
        <span className="grid size-12 place-items-center rounded-2xl bg-primary text-white">
          <Store aria-hidden="true" size={25} />
        </span>
        <p className="mt-6 text-xs font-bold tracking-[0.15em] text-primary uppercase">
          CITYWALK partner page
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
          {access === "other" ? "This is not a partner account" : "Partner sign in"}
        </h1>
        <p className="mt-3 text-sm leading-6 text-text-secondary">
          {access === "other"
            ? "The account you are signed in with has no active partner page. Sign out, then sign in with the account from your CITYWALK invitation."
            : "For museums, hotels and other CITYWALK partners. Use the account from your CITYWALK invitation."}
        </p>
        {access === "other"
          ? <div className="mt-6"><AdminLogoutButton signInPath="/partner/login" /></div>
          : <AdminLoginForm destination="/partner" />}
      </section>
    </main>
  );
}

async function partnerAccess(): Promise<"partner" | "other" | "signed-out"> {
  try {
    await requirePartner();
    return "partner";
  } catch (error) {
    if (error instanceof AdminAuthorizationError) return error.status === 401 ? "signed-out" : "other";
    throw error;
  }
}
