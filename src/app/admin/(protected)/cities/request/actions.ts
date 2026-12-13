"use server";

import { redirect } from "next/navigation";

import { AdminAuthorizationError, requireStaff } from "@/lib/admin/authorization.server";
import { adminAuthorizationRedirectPath } from "@/lib/admin/pageAuthorization.server";
import { CityRequestError, parseCityRequest, requestCity } from "@/lib/admin/staff/cityRequest.server";

const REQUEST_PATH = "/admin/cities/request";

export async function requestCityAction(formData: FormData) {
  let destination: string;
  try {
    const actor = await requireStaff();
    await requestCity(actor, parseCityRequest(Object.fromEntries(formData)));
    destination = `${REQUEST_PATH}?sent=1`;
  } catch (error) {
    if (error instanceof AdminAuthorizationError) redirect(adminAuthorizationRedirectPath(error));
    const code = error instanceof CityRequestError
      ? error.code
      : (error as { code?: string })?.code === "UNAVAILABLE" ? "EMAIL_UNAVAILABLE" : "FAILED";
    destination = `${REQUEST_PATH}?error=${code}`;
  }
  redirect(destination);
}
