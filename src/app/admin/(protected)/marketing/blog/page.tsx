import Link from "next/link";

import { AdminPageHeader } from "@/components/admin/AdminContentUi";
import { BLOG_STATUS_LABELS } from "@/lib/admin/blog/workflow";
import { getBlogAdminAccess, listBlogPostsForAdmin } from "@/lib/admin/blog/service.server";
import { withAdminPageAccess } from "@/lib/admin/pageAuthorization.server";
import type { BlogStatus } from "@/lib/blog/blog";

export const metadata = { title: "Blog | CITYWALK Control Center" };

export default async function AdminBlogPage() {
  const [posts, access] = await withAdminPageAccess(Promise.all([listBlogPostsForAdmin(), getBlogAdminAccess()]));
  return (
    <section>
      <Link className="text-sm font-semibold text-primary hover:underline" href="/admin/marketing">← Marketing</Link>
      <AdminPageHeader
        actionHref={access.canManage ? "/admin/marketing/blog/new" : undefined}
        actionLabel="New post"
        description="Articles for getcitywalk.com/blog. A post is public only after someone with publish rights publishes it."
        eyebrow="Marketing · Blog"
        title="Blog posts"
      />
      {posts.length === 0 ? (
        <p className="surface-card mt-6 p-5 text-sm text-text-secondary">No posts yet. Create the first draft to get started.</p>
      ) : (
        <div className="surface-card mt-6 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead><tr className="border-b border-border text-xs text-text-secondary">
              <th className="p-3">Title</th><th className="p-3">Language</th><th className="p-3">Status</th><th className="p-3">Updated</th>
            </tr></thead>
            <tbody>
              {posts.map((post) => (
                <tr className="border-b border-border last:border-0" key={post.id}>
                  <td className="p-3"><Link className="font-semibold text-primary hover:underline" href={`/admin/marketing/blog/${post.id}`}>{post.title}</Link></td>
                  <td className="p-3">{post.locale.toUpperCase()}</td>
                  <td className="p-3">{BLOG_STATUS_LABELS[post.status as BlogStatus]}</td>
                  <td className="p-3">{post.updatedAt.toISOString().slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
