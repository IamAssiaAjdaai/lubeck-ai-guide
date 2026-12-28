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
import { MediaNotFoundError } from "@/lib/media/types";
import {
  createPortalPlace,
  savePortalProfile,
  submitPortalPlace,
  submitPortalProfile,
  updatePortalPlace,
} from "@/lib/partners/portal.server";

export async function savePartnerProfileAction(formData: FormData) {
  await run("/partner", () => savePortalProfile(Object.fromEntries(formData), expectedUpdatedAtFromFormData(formData)));
}

export async function submitPartnerProfileAction() {
  await run("/partner", submitPortalProfile, "sent");
}

export async function createPartnerPlaceAction(formData: FormData) {
  let destination = "/partner/places/new";
  try {
    const { id } = await createPortalPlace(Object.fromEntries(formData));
    destination = `/partner/places/${id}?saved=1`;
  } catch (error) {
    destination += `?error=${encodeURIComponent(message(error))}`;
  }
  revalidatePath("/partner", "layout");
  redirect(destination);
}

export async function updatePartnerPlaceAction(id: number, formData: FormData) {
  const language = formData.get("locale");
  await run(
    `/partner/places/${placeId(id)}`,
    () => updatePortalPlace(placeId(id), Object.fromEntries(formData), expectedUpdatedAtFromFormData(formData)),
    "saved",
    typeof language === "string" ? { language } : {},
  );
}

/** One step for the partner: keep what they typed, then send the saved draft. */
export async function saveAndSendPartnerPlaceAction(id: number, formData: FormData) {
  const language = formData.get("locale");
  await run(
    `/partner/places/${placeId(id)}`,
    async () => {
      await updatePortalPlace(placeId(id), Object.fromEntries(formData), expectedUpdatedAtFromFormData(formData));
      await submitPortalPlace(placeId(id));
    },
    "sent",
    typeof language === "string" ? { language } : {},
  );
}

export async function submitPartnerPlaceAction(id: number) {
  await run(`/partner/places/${placeId(id)}`, () => submitPortalPlace(placeId(id)), "sent");
}

async function run(path: string, change: () => Promise<unknown>, done = "saved", query: Record<string, string> = {}) {
  const params = new URLSearchParams(query);
  try {
    await change();
    params.set(done, "1");
  } catch (error) {
    params.set("error", message(error));
  }
  revalidatePath("/partner", "layout");
  redirect(`${path}?${params}`);
}

// Server action arguments come from the client, so check them again.
function placeId(value: unknown): number {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 && id <= 2_147_483_647 ? id : 0;
}

function message(error: unknown): string {
  if (error instanceof AdminAuthorizationError) return "Your account cannot make this change.";
  return error instanceof CmsValidationError ||
    error instanceof CmsContentConflictError ||
    error instanceof CmsContentIntegrityError ||
    error instanceof CmsContentNotFoundError ||
    error instanceof MediaNotFoundError
    ? error.message
    : "Something went wrong. Nothing was changed.";
}
