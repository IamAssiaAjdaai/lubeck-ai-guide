import { confirmedContactChannels, hasUnsupportedContact } from "./copy-contact";
import { withPostBasedPlan } from "./campaign-tasks";
import { assessClaimRisk } from "./sufficiency";
import { assessCopywritingQuality } from "./copywriting-v2.quality";
import {
  validateCopywritingV2,
  type CopywritingV2,
  type Pack,
} from "./pack.contract";

export function applyCopywritingV2(
  pack: Pack,
  raw: unknown,
  themeFactIds: readonly string[],
): Pack {
  const copy: CopywritingV2 = validateCopywritingV2(raw, themeFactIds);

  if (
    pack.posts.length !== 3 ||
    pack.posts.some(
      (post, i) =>
        post.factIds.length !== 1 ||
        post.factIds[0] !== themeFactIds[i],
    )
  ) {
    throw new Error("PACK_THEME_MISMATCH");
  }

  const qualityIssue = assessCopywritingQuality(copy);
  if (qualityIssue) throw new Error(qualityIssue);

  const risk = assessClaimRisk(
    copy.posts.flatMap(post => [
      post.hook,
      post.caption,
      post.cta,
    ]),
  );

  if (risk) {
    throw new Error("COPYWRITING_CLAIM_REVIEW_REQUIRED");
  }

  const approvedIds = new Set(pack.facts.map((fact) => fact.id));
  if (themeFactIds.some((id) => !approvedIds.has(id))) {
    throw new Error("UNAPPROVED_COPY_FACT");
  }

  const contact = confirmedContactChannels(pack.facts);
  if (copy.posts.some(post => hasUnsupportedContact(post.cta, contact))) {
    throw new Error("COPYWRITING_UNSUPPORTED_CONTACT");
  }

  return withPostBasedPlan({
    ...pack,
    posts: pack.posts.map((post, i) => ({
      ...post,
      text: [
        copy.posts[i].hook,
        copy.posts[i].caption,
        copy.posts[i].cta,
      ].join("\n\n"),
    })),
    hooks: copy.posts.map((post) => post.hook),
    cta: copy.posts[0].cta,
    editorialStatus: "draft",
  });
}
