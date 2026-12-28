import Link from "next/link";
import { notFound } from "next/navigation";

import { AdminNotice } from "@/components/admin/AdminContentForms";
import { AdminPageHeader } from "@/components/admin/AdminContentUi";
import { BlogEditorForm } from "@/components/admin/BlogEditor";
import { changeBlogPostStatusAction, updateBlogPostAction } from "@/app/admin/(protected)/marketing/blog/actions";
import { BlogAdminError, getBlogAdminAccess, getBlogPostForAdmin, listCoverCandidates } from "@/lib/admin/blog/service.server";
import { BLOG_STATUS_LABELS, BLOG_TRANSITION_LABELS, getBlogTransitionCapability, nextBlogStatuses } from "@/lib/admin/blog/workflow";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";
import { blogPath, type BlogStatus } from "@/lib/blog/blog";

export const metadata = { title: "Edit blog post | CITYWALK Control Center" };

export default async function EditBlogPostPage({
  params,
  searchParams,
}: Readonly<{ params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; saved?: string }> }>) {
  const { id } = await params;
  const [query, access, covers, post] = await withAdminPageAccess(Promise.all([
    searchParams,
    getBlogAdminAccess(),
    listCoverCandidates(),
    getBlogPostForAdmin(id).catch((error: unknown) => {
      if (error instanceof BlogAdminError) notFound();
      throw error;
    }),
  ]));
  const status = post.status as BlogStatus;
  const rights = { "marketing:manage": access.canManage, "publishing:review": access.canReview, "publishing:publish": access.canPublish } as Record<string, boolean>;
  const steps = nextBlogStatuses(status).filter((to) => rights[getBlogTransitionCapability(status, to) ?? ""]);
  const canEdit = status !== "archived" && (status === "published" ? access.canPublish : access.canManage);
  return (
    <section>
      <Link className="text-sm font-semibold text-primary hover:underline" href="/admin/marketing/blog">← Blog posts</Link>
      <AdminPageHeader
        description={`${BLOG_STATUS_LABELS[status]}${status === "published" ? ` · live at ${blogPath(post.locale as "de" | "en", post.slug)}` : " · not public"}`}
        eyebrow="Marketing · Blog"
        title={post.title}
      />
      <AdminNotice error={query.error} saved={query.saved} />
      {steps.length > 0 ? (
        <div className="mt-5 flex flex-wrap gap-3">
          {steps.map((to) => (
            <form action={changeBlogPostStatusAction.bind(null, post.id, to)} key={to}>
              <button className={to === "published" ? "button-primary min-h-11 px-5" : "button-secondary min-h-11 px-5"} type="submit">{BLOG_TRANSITION_LABELS[to]}</button>
            </form>
          ))}
        </div>
      ) : null}
      {canEdit ? (
        <BlogEditorForm action={updateBlogPostAction.bind(null, post.id)} covers={covers} post={post} submitLabel={status === "published" ? "Save changes (live at once)" : "Save draft"} />
      ) : (
        <p className="surface-card mt-6 p-5 text-sm text-text-secondary">
          {status === "archived" ? "Restore this post to draft to edit it." : "You do not have permission to edit this post."}
        </p>
      )}
    </section>
  );
}
