import Link from "next/link";

import { AdminNotice } from "@/components/admin/AdminContentForms";
import { AdminPageHeader } from "@/components/admin/AdminContentUi";
import { BlogEditorForm } from "@/components/admin/BlogEditor";
import { createBlogPostAction } from "@/app/admin/(protected)/marketing/blog/actions";
import { getBlogAdminAccess, listBlogPostsForAdmin, listCoverCandidates } from "@/lib/admin/blog/service.server";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";

export const metadata = { title: "New blog post | CITYWALK Control Center" };

export default async function NewBlogPostPage({ searchParams }: Readonly<{ searchParams: Promise<{ error?: string }> }>) {
  const [query, access, posts, covers] = await withAdminPageAccess(Promise.all([searchParams, getBlogAdminAccess(), listBlogPostsForAdmin(), listCoverCandidates()]));
  return (
    <section>
      <Link className="text-sm font-semibold text-primary hover:underline" href="/admin/marketing/blog">← Blog posts</Link>
      <AdminPageHeader description="Write a draft. It stays private until it is reviewed and published." eyebrow="Marketing · Blog" title="New post" />
      <AdminNotice error={query.error} />
      {access.canManage ? (
        <BlogEditorForm action={createBlogPostAction} covers={covers} submitLabel="Save draft" translatable={posts} />
      ) : (
        <p className="surface-card mt-6 p-5 text-sm text-text-secondary">Marketing edit access is required to write a post.</p>
      )}
    </section>
  );
}
