import { readFileSync, writeFileSync } from "node:fs";
import { randomInt } from "node:crypto";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const dir = dirname(fileURLToPath(import.meta.url));
const dataset = JSON.parse(
  readFileSync(join(dir, "editorial-ab-cases.json"), "utf8")
);

const posts = dataset.posts.map(p => ({ ...p }));

for (let i = posts.length - 1; i > 0; i--) {
  const j = randomInt(i + 1);
  [posts[i], posts[j]] = [posts[j], posts[i]];
}

const key = {};
const review = posts.map((post, i) => {
  const reviewId = `R${String(i + 1).padStart(2, "0")}`;
  key[reviewId] = {
    variant: post.variant,
    postIndex: post.postIndex
  };

  return {
    reviewId,
    text: post.text,
    scores: {
      hook: null,
      audience: null,
      value: null,
      germanCta: null
    },
    unsupportedClaims: null,
    usable: null,
    notes: ""
  };
});

writeFileSync(
  join(dir, "blind-review.json"),
  JSON.stringify({
    instructions: "Score 0-5 per criterion. Check source claims separately. Do not infer commercial performance.",
    facts: dataset.facts,
    audience: dataset.audience,
    goal: dataset.goal,
    posts: review
  }, null, 2) + "\n"
);

writeFileSync(
  join(dir, "blind-review-key.json"),
  JSON.stringify(key, null, 2) + "\n"
);

console.log(`BLIND_REVIEW_PREPARED: ${review.length} posts`);
console.log("Review: apps/marketing-saas-api/evals/blind-review.json");
console.log("Key: apps/marketing-saas-api/evals/blind-review-key.json");
