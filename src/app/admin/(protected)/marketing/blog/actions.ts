"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { AdminAuthorizationError } from "@/lib/admin/authorization.server";
import {
  BlogAdminError,
  changeBlogPostStatus,
  createBlogPost,
  parseBlogEditorForm,
  updateBlogPost,
} from "@/lib/admin/blog/service.server";

function message(error: unknown): string {
  if (error instanceof BlogAdminError || error instanceof AdminAuthorizationError) {
    return error instanceof AdminAuthorizationError ? "You do not have permission for this action." : error.message;
  }
  return "Blog operation failed.";
}

function revalidateBlog() {
  revalidatePath("/admin/marketing/blog");
  for (const path of ["/blog", "/en/blog", "/sitemap.xml"]) revalidatePath(path);
}

export async function createBlogPostAction(formData: FormData) {
  let destination = "/admin/marketing/blog/new";
  try {
    const post = await createBlogPost(parseBlogEditorForm(formData));
    revalidateBlog();
    destination = `/admin/marketing/blog/${post.id}?saved=1`;
  } catch (error) {
    destination = `${destination}?error=${encodeURIComponent(message(error))}`;
  }
  redirect(destination);
}

export async function updateBlogPostAction(id: string, formData: FormData) {
  let destination = `/admin/marketing/blog/${id}`;
  try {
    await updateBlogPost(id, parseBlogEditorForm(formData));
    revalidateBlog();
    destination += "?saved=1";
  } catch (error) {
    destination += `?error=${encodeURIComponent(message(error))}`;
  }
  redirect(destination);
}

export async function changeBlogPostStatusAction(id: string, status: string) {
  let destination = `/admin/marketing/blog/${id}`;
  try {
    await changeBlogPostStatus(id, status);
    revalidateBlog();
    destination += "?saved=1";
  } catch (error) {
    destination += `?error=${encodeURIComponent(message(error))}`;
  }
  redirect(destination);
}
