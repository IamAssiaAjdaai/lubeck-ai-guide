import { redirect } from "next/navigation";

import {
  AdminPageHeader,
  Cell,
  ContentTable,
  EmptyContent,
  HeaderCell,
  TableHead,
} from "@/components/admin/AdminContentUi";
import { ConfirmSubmitButton } from "@/components/admin/ConfirmSubmitButton";
import { getAdminCapabilityOutcome } from "@/lib/admin/authorization.server";
import { isPartnerRole, PARTNER_ROLES } from "@/lib/admin/permissions";
import { INVITABLE_STAFF_ROLES, listStaff } from "@/lib/admin/staff/service.server";

import {
  changeStaffRoleAction,
  changeStaffScopeAction,
  inviteStaffAction,
  revokeInvitationAction,
  revokeStaffAccessAction,
} from "./actions";

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super admin",
  admin: "Admin",
  content_editor: "Content editor",
  reviewer_publisher: "Reviewer & publisher",
  partner_editor: "Partner editor",
  partner_viewer: "Partner viewer",
};

const SAVED: Record<string, string> = {
  invited: "Invitation sent.",
  invitation_revoked: "Invitation cancelled.",
  role_changed: "Role changed.",
  scope_changed: "City access changed.",
  access_revoked: "Access revoked and all of that person's sessions ended.",
};

const ERRORS: Record<string, string> = {
  INVALID_INPUT: "Check the email, role and at least one city. Partner roles need a partner instead.",
  FORBIDDEN_SCOPE: "You can only grant cities you manage yourself.",
  FORBIDDEN_TARGET: "You are not allowed to make that change.",
  EMAIL_IN_USE: "An account already exists for this email. Existing accounts are never converted into staff.",
  NOT_FOUND: "That staff member or invitation no longer exists.",
  EMAIL_UNAVAILABLE: "Invitation email is not configured on this server. Nothing was created.",
  FAILED: "Something went wrong. Nothing was changed.",
};

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

function CityChecklist({ cities, selected, name }: Readonly<{
  cities: ReadonlyArray<{ id: number; slug: string }>;
  selected: readonly number[];
  name: string;
}>) {
  return (
    <fieldset className="flex flex-wrap gap-3">
      <legend className="sr-only">Cities</legend>
      {cities.map((city) => (
        <label className="flex items-center gap-2 text-sm" key={city.id}>
          <input defaultChecked={selected.includes(city.id)} name={name} type="checkbox" value={city.id} />
          {city.slug}
        </label>
      ))}
    </fieldset>
  );
}

export default async function StaffPage({
  searchParams,
}: Readonly<{ searchParams: Promise<{ saved?: string; error?: string }> }>) {
  const access = await getAdminCapabilityOutcome("staff:manage");
  if (access.kind === "unauthenticated") redirect("/admin/login");
  if (access.kind === "forbidden") redirect("/admin/unauthorized?reason=capability");

  const { saved, error } = await searchParams;
  const { staff, pending, cities, grantableCities, grantablePartners } = await listStaff(access.context);
  const cityName = new Map(cities.map((city) => [city.id, city.slug]));
  const scopeLabel = (globalAccess: boolean, cityIds: readonly number[], partnerName: string | null) =>
    partnerName ? `Partner: ${partnerName}` : globalAccess ? "All cities" : cityIds.map((id) => cityName.get(id) ?? `#${id}`).join(", ") || "None";

  return (
    <section>
      <AdminPageHeader
        description="Invite collaborators, set their role and cities, and revoke access. Every change is recorded in the staff audit log."
        eyebrow="Administration"
        title="Staff"
      />
      {saved && SAVED[saved] ? <p className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800" role="status">{SAVED[saved]}</p> : null}
      {error ? <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-800" role="alert">{ERRORS[error] ?? ERRORS.FAILED}</p> : null}

      <form action={inviteStaffAction} className="surface-card mt-6 grid gap-4 p-6">
        <h2 className="text-lg font-bold">Invite by email</h2>
        <label className="grid gap-2 text-sm font-semibold">
          Email
          <input className="min-h-11 rounded-xl border border-border px-3" maxLength={254} name="email" required type="email" />
        </label>
        <label className="grid gap-2 text-sm font-semibold">
          Role
          <select className="min-h-11 rounded-xl border border-border px-3" name="role" required>
            {INVITABLE_STAFF_ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
          </select>
        </label>
        <div className="grid gap-2 text-sm font-semibold">
          City access
          {grantableCities.length
            ? <CityChecklist cities={grantableCities} name="cityIds" selected={[]} />
            : <p className="font-normal text-text-secondary">You do not manage any city.</p>}
        </div>
        <p className="text-xs text-text-secondary">The link expires after 72 hours. Accepting it creates a separate, verified staff account.</p>
        <button className="button-primary min-h-11 justify-self-start px-5" type="submit">Send invitation</button>
      </form>

      <form action={inviteStaffAction} className="surface-card mt-6 grid gap-4 p-6">
        <h2 className="text-lg font-bold">Invite a partner</h2>
        <p className="text-sm text-text-secondary">For people who work at a museum, hotel or attraction. They use a separate partner page and never see this Admin. A partner editor prepares drafts for review; a partner viewer only reads what is published.</p>
        {grantablePartners.length ? <>
          <label className="grid gap-2 text-sm font-semibold">
            Email
            <input className="min-h-11 rounded-xl border border-border px-3" maxLength={254} name="email" required type="email" />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-2 text-sm font-semibold">
              Partner
              <select className="min-h-11 rounded-xl border border-border px-3" defaultValue="" name="partnerId" required>
                <option disabled value="">Choose a partner</option>
                {grantablePartners.map((partner) => <option key={partner.id} value={partner.id}>{partner.name}</option>)}
              </select>
            </label>
            <label className="grid gap-2 text-sm font-semibold">
              Role
              <select className="min-h-11 rounded-xl border border-border px-3" name="role" required>
                {PARTNER_ROLES.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
              </select>
            </label>
          </div>
          <p className="text-xs text-text-secondary">The link expires after 72 hours. Accepting it creates a separate, verified account.</p>
          <button className="button-primary min-h-11 justify-self-start px-5" type="submit">Invite partner</button>
        </> : <p className="text-sm">Add a partner under Partners first.</p>}
      </form>

      <h2 className="mt-10 text-lg font-bold">Staff members</h2>
      {staff.length === 0 ? <EmptyContent>No staff members in your scope.</EmptyContent> : (
        <ContentTable>
          <TableHead>
            <HeaderCell>Name</HeaderCell>
            <HeaderCell>Email</HeaderCell>
            <HeaderCell>Role</HeaderCell>
            <HeaderCell>Scope</HeaderCell>
            <HeaderCell>Status</HeaderCell>
            <HeaderCell>Last sign-in (UTC)</HeaderCell>
            <HeaderCell>Actions</HeaderCell>
          </TableHead>
          <tbody>
            {staff.map((member) => (
              <tr key={member.membershipId}>
                <Cell>{member.name}</Cell>
                <Cell>{member.email}</Cell>
                <Cell>{ROLE_LABELS[member.role] ?? member.role}</Cell>
                <Cell>{scopeLabel(member.globalAccess, member.cityIds, member.partnerName)}</Cell>
                <Cell>{member.active ? "Active" : "Revoked"}</Cell>
                <Cell>{member.lastSignInAt ? dateFormat.format(member.lastSignInAt) : "Never"}</Cell>
                <Cell>
                  {member.manageable && member.active ? (
                    <div className="grid gap-3">
                      <form action={changeStaffRoleAction.bind(null, member.membershipId)} className="flex gap-2">
                        <select aria-label={`Role for ${member.name}`} className="min-h-9 rounded-lg border border-border px-2" defaultValue={member.role} name="role">
                          {(isPartnerRole(member.role) ? PARTNER_ROLES : INVITABLE_STAFF_ROLES).map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                        </select>
                        <button className="button-secondary min-h-9 px-3" type="submit">Change role</button>
                      </form>
                      {isPartnerRole(member.role) ? null : <form action={changeStaffScopeAction.bind(null, member.membershipId)} className="grid gap-2">
                        <CityChecklist cities={grantableCities} name="cityIds" selected={member.cityIds} />
                        <button className="button-secondary min-h-9 justify-self-start px-3" type="submit">Save cities</button>
                      </form>}
                      <form action={revokeStaffAccessAction.bind(null, member.membershipId)}>
                        <ConfirmSubmitButton className="button-secondary min-h-9 px-3 text-red-700" confirmation={`Revoke ${member.name}'s staff access and end all their sessions?`}>
                          Revoke access
                        </ConfirmSubmitButton>
                      </form>
                    </div>
                  ) : <span className="text-text-secondary">—</span>}
                </Cell>
              </tr>
            ))}
          </tbody>
        </ContentTable>
      )}

      <h2 className="mt-10 text-lg font-bold">Pending invitations</h2>
      {pending.length === 0 ? <EmptyContent>No pending invitations.</EmptyContent> : (
        <ContentTable>
          <TableHead>
            <HeaderCell>Email</HeaderCell>
            <HeaderCell>Role</HeaderCell>
            <HeaderCell>Scope</HeaderCell>
            <HeaderCell>Expires (UTC)</HeaderCell>
            <HeaderCell>Actions</HeaderCell>
          </TableHead>
          <tbody>
            {pending.map((invitation) => (
              <tr key={invitation.id}>
                <Cell>{invitation.email}</Cell>
                <Cell>{ROLE_LABELS[invitation.role] ?? invitation.role}</Cell>
                <Cell>{scopeLabel(false, invitation.cityIds, invitation.partnerName)}</Cell>
                <Cell>{invitation.expired ? "Expired" : dateFormat.format(invitation.expiresAt)}</Cell>
                <Cell>
                  <form action={revokeInvitationAction.bind(null, invitation.id)}>
                    <ConfirmSubmitButton className="button-secondary min-h-9 px-3" confirmation={`Cancel the invitation for ${invitation.email}?`}>
                      Cancel invitation
                    </ConfirmSubmitButton>
                  </form>
                </Cell>
              </tr>
            ))}
          </tbody>
        </ContentTable>
      )}
    </section>
  );
}
