import type { Pack } from "./pack.contract";

/**
 * Validate saved fact references before review or export.
 * This is structural validation, NOT semantic fact checking.
 */
export function hasValidPostEvidence(pack: Pack): boolean {
  if (!Array.isArray(pack.facts) ||
      !Array.isArray(pack.posts) ||
      pack.posts.length !== 3) {
    return false;
  }

  const ids = new Set<string>();

  for (const fact of pack.facts) {
    if (
      typeof fact.id !== "string" ||
      !fact.id.trim() ||
      ids.has(fact.id) ||
      typeof fact.statement !== "string" ||
      !fact.statement.trim() ||
      !Array.isArray(fact.sourceUrls)
    ) {
      return false;
    }

    ids.add(fact.id);
  }

  return pack.posts.every(post => {
    if (!Array.isArray(post.factIds) ||
        post.factIds.length === 0) {
      return false;
    }

    const refs = new Set(post.factIds);

    return (
      refs.size === post.factIds.length &&
      post.factIds.every(
        id => typeof id === "string" && ids.has(id)
      )
    );
  });
}
