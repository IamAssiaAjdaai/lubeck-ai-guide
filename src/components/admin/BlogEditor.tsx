import type { ReactNode } from "react";

import type { AdminBlogPost } from "@/lib/admin/blog/service.server";
import { BLOG_LIMITS } from "@/lib/blog/blog";

const inputClass =
  "min-h-11 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm text-text-primary outline-none transition focus:border-primary focus:ring-2 focus:ring-blue-100";

function Field({ label, hint, children }: Readonly<{ label: string; hint?: string; children: ReactNode }>) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <span className="mt-1.5 block">{children}</span>
      {hint ? <span className="mt-1 block text-xs font-normal text-text-secondary">{hint}</span> : null}
    </label>
  );
}

export function BlogEditorForm({
  action,
  post,
  translatable = [],
  covers = [],
  submitLabel,
}: Readonly<{
  action: (formData: FormData) => Promise<void>;
  post?: AdminBlogPost;
  translatable?: readonly Pick<AdminBlogPost, "id" | "title" | "locale">[];
  covers?: readonly Readonly<{ id: number; label: string }>[];
  submitLabel: string;
}>) {
  const locked = Boolean(post);
  return (
    <form action={action} className="surface-card mt-6 space-y-5 p-5 sm:p-7">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Language">
          <select className={inputClass} defaultValue={post?.locale ?? "de"} disabled={locked} name="locale">
            <option value="de">German</option>
            <option value="en">English</option>
          </select>
          {locked ? <input name="locale" type="hidden" value={post?.locale} /> : null}
        </Field>
        <Field label="URL name" hint={locked ? "Fixed once created, so the public link never changes." : "Lowercase letters, digits and hyphens, for example one-day-in-luebeck."}>
          <input className={inputClass} defaultValue={post?.slug} maxLength={120} name="slug" readOnly={locked} required />
        </Field>
      </div>
      {!locked && translatable.length > 0 ? (
        <Field label="Translation of" hint="Optional. Links the two language versions, so hreflang is only set between versions that exist.">
          <select className={inputClass} defaultValue="" name="translationOf">
            <option value="">A new article</option>
            {translatable.map((item) => (
              <option key={item.id} value={item.id}>{item.title} ({item.locale.toUpperCase()})</option>
            ))}
          </select>
        </Field>
      ) : null}
      <Field label="Title">
        <input className={inputClass} defaultValue={post?.title} maxLength={BLOG_LIMITS.title} name="title" required />
      </Field>
      <Field label="Summary" hint="Shown in the list and in search results.">
        <textarea className={inputClass} defaultValue={post?.summary} maxLength={BLOG_LIMITS.summary} name="summary" required rows={3} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Cover image" hint="Only approved public images with verified usage rights are listed. Upload and verify images in Media first.">
          <select className={inputClass} defaultValue={post?.coverMediaAssetId ?? ""} name="coverMediaAssetId">
            <option value="">No cover image</option>
            {post?.coverMediaAssetId && !covers.some((cover) => cover.id === post.coverMediaAssetId) ? (
              <option value={post.coverMediaAssetId}>Current image (rights need review)</option>
            ) : null}
            {covers.map((cover) => <option key={cover.id} value={cover.id}>{cover.label}</option>)}
          </select>
        </Field>
        <Field label="Cover description (alt text)" hint="Required with a cover. Describe what the image shows.">
          <input className={inputClass} defaultValue={post?.coverAlt ?? ""} maxLength={BLOG_LIMITS.coverAlt} name="coverAlt" />
        </Field>
      </div>
      <Field label="Article text" hint="A blank line starts a new paragraph. A line starting with ## is a heading. HTML is not supported.">
        <textarea className={`${inputClass} font-mono`} defaultValue={post?.body} maxLength={BLOG_LIMITS.body} name="body" required rows={18} />
      </Field>
      <button className="button-primary min-h-11 px-5" type="submit">{submitLabel}</button>
    </form>
  );
}
