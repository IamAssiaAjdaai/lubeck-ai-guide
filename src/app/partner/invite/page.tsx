import { UserPlus } from "lucide-react";

import { AcceptStaffInvitationForm } from "@/components/admin/AcceptStaffInvitationForm";

export const metadata = {
  title: "Accept partner invitation | CITYWALK",
  robots: { index: false, follow: false },
};

export default function AcceptPartnerInvitationPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f6f7fb] px-4 py-10">
      <section className="w-full max-w-md rounded-3xl border border-border bg-white p-6 shadow-[0_24px_70px_rgba(23,23,23,0.08)] sm:p-9">
        <span className="grid size-12 place-items-center rounded-2xl bg-primary text-white">
          <UserPlus aria-hidden="true" size={25} />
        </span>
        <p className="mt-6 text-xs font-bold tracking-[0.15em] text-primary uppercase">
          CITYWALK partner page
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
          Accept partner invitation
        </h1>
        <p className="mt-3 text-sm leading-6 text-text-secondary">
          Choose your name and password. This creates a separate account
          for your partner page; it does not use or change any traveler account.
        </p>
        <AcceptStaffInvitationForm signInPath="/partner/login" />
      </section>
    </main>
  );
}
