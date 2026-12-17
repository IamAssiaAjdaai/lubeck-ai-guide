import { isPrivateEditorialOrigin } from "./environment";

const token = typeof __DEV__ !== "undefined" && __DEV__ && process.env.EXPO_PUBLIC_CITYWALK_ENV === "development"
  ? process.env.EXPO_PUBLIC_CITYWALK_EDITORIAL_PREVIEW_TOKEN : undefined;
const previewPath = "/api/dev/editorial-preview/";

export function localEditorialPreview(origin: string, citySlug: string) {
  if (!token || !/^[a-f0-9]{64}$/.test(token) || citySlug !== "lubeck") return;
  if (!isPrivateEditorialOrigin(origin)) return;
  return { headers: { Authorization: "Bearer " + token }, path: previewPath };
}
