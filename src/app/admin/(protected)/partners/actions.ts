"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { AdminAuthorizationError } from "@/lib/admin/authorization.server";
import { expectedUpdatedAtFromFormData } from "@/lib/admin/content/formData";
import {
  CmsContentConflictError,
  CmsContentIntegrityError,
  CmsContentNotFoundError,
} from "@/lib/admin/content/repository.server";
import { CmsValidationError } from "@/lib/admin/content/validation";
import type { PartnerContentKind } from "@/lib/partners/repository.server";
import {
  createAuthorizedPartner,
  publishAuthorizedPartner,
  returnAuthorizedPartnerToDraft,
  setAuthorizedPartnerContent,
  setAuthorizedPartnershipEnded,
  submitAuthorizedPartner,
  updateAuthorizedPartner,
} from "@/lib/partners/service.server";
import { partnerInputFromFormData } from "@/lib/partners/validation";

export async function createPartnerAction(formData: FormData) {
  let destination = "/admin/partners/new";
  try {
    const partner = await createAuthorizedPartner(partnerInputFromFormData(formData));
    destination = `/admin/partners/${partner.id}?saved=1`;
    revalidatePath("/admin/partners");
  } catch (error) {
    destination += `?error=${encodeURIComponent(actionError(error))}`;
  }
  redirect(destination);
}

export async function updatePartnerAction(id: number, formData: FormData) {
  await run(id, () => updateAuthorizedPartner(id, partnerInputFromFormData(formData), expectedUpdatedAtFromFormData(formData)));
}

export async function submitPartnerAction(id: number) {
  await run(id, () => submitAuthorizedPartner(id));
}

export async function returnPartnerAction(id: number) {
  await run(id, () => returnAuthorizedPartnerToDraft(id));
}

export async function publishPartnerAction(id: number, formData: FormData) {
  await run(id, () => publishAuthorizedPartner(id, expectedUpdatedAtFromFormData(formData)));
}

export async function setPartnershipEndedAction(id: number, ended: boolean) {
  await run(id, () => setAuthorizedPartnershipEnded(id, ended));
}

export async function attachPartnerContentAction(id: number, kind: PartnerContentKind, formData: FormData) {
  await run(id, () => setAuthorizedPartnerContent(id, contentKind(kind), contentId(formData.get("contentId")), true));
}

export async function detachPartnerContentAction(id: number, kind: PartnerContentKind, content: number) {
  await run(id, () => setAuthorizedPartnerContent(id, contentKind(kind), contentId(content), false));
}

async function run(id: number, change: () => Promise<unknown>) {
  let destination = `/admin/partners/${id}`;
  try {
    await change();
    revalidatePath("/admin/partners");
    revalidatePath(destination);
    destination += "?saved=1";
  } catch (error) {
    destination += `?error=${encodeURIComponent(actionError(error))}`;
  }
  redirect(destination);
}

// Server action arguments come from the client, so check them again.
function contentKind(value: unknown): PartnerContentKind {
  if (value !== "place" && value !== "tour") throw new CmsValidationError(["Choose a place or a walk."]);
  return value;
}

function contentId(value: unknown): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new CmsValidationError(["Choose a place or a walk."]);
  return id;
}

function actionError(error: unknown): string {
  return error instanceof CmsValidationError ||
    error instanceof CmsContentConflictError ||
    error instanceof CmsContentIntegrityError ||
    error instanceof CmsContentNotFoundError ||
    error instanceof AdminAuthorizationError
    ? error.message
    : "Partner operation failed.";
}
