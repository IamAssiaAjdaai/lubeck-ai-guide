import Link from "next/link";

import { AdminPageHeader, Cell, ContentTable, EmptyContent, HeaderCell, StatusBadge, TableHead } from "@/components/admin/AdminContentUi";
import { requireStaff } from "@/lib/admin/authorization.server";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";
import { hasActiveStaffCapability } from "@/lib/admin/permissions";
import { listAuthorizedPartners } from "@/lib/partners/service.server";

export default async function PartnersPage() {
  const [partners, admin] = await withAdminPageAccess(Promise.all([listAuthorizedPartners(), requireStaff()]));
  const canManage = hasActiveStaffCapability(admin.staff, "partners:manage");
  return <section>
    <AdminPageHeader
      actionHref={canManage ? "/admin/partners/new" : undefined}
      actionLabel={canManage ? "Add partner" : undefined}
      description="Museums, hotels and attractions that own places and walks. Travelers see a partner's name and logo only after CITYWALK has approved them."
      eyebrow="Partners"
      title="Partners"
    />
    {partners.length === 0 ? <EmptyContent>No partners in your assigned cities yet.</EmptyContent> : <ContentTable>
      <TableHead><HeaderCell>Partner</HeaderCell><HeaderCell>Type</HeaderCell><HeaderCell>City</HeaderCell><HeaderCell>Profile</HeaderCell><HeaderCell>Travelers see</HeaderCell></TableHead>
      <tbody>{partners.map((partner) => <tr key={partner.id}>
        <Cell><Link className="font-bold text-primary underline underline-offset-4" href={`/admin/partners/${partner.id}`}>{partner.name}</Link></Cell>
        <Cell>{partner.type}</Cell>
        <Cell>{partner.cityName}</Cell>
        <Cell><StatusBadge status={partner.publicationStatus} /></Cell>
        <Cell>{partner.endedAt ? "Partnership ended" : partner.publishedProfile ? "Approved branding" : "Nothing yet"}</Cell>
      </tr>)}</tbody>
    </ContentTable>}
  </section>;
}
